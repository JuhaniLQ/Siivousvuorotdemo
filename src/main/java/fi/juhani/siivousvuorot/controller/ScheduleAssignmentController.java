package fi.juhani.siivousvuorot.controller;

import fi.juhani.siivousvuorot.entity.CustomerEntity;
import fi.juhani.siivousvuorot.entity.EmployeeEntity;
import fi.juhani.siivousvuorot.entity.ExtraCleaningVisitEntity;
import fi.juhani.siivousvuorot.entity.VisitAssignmentEntity;
import fi.juhani.siivousvuorot.repository.CustomerRepository;
import fi.juhani.siivousvuorot.repository.EmployeeAbsenceRepository;
import fi.juhani.siivousvuorot.repository.EmployeeRepository;
import fi.juhani.siivousvuorot.repository.VisitAssignmentRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.List;

@RestController
@RequestMapping("/schedule/assignments")
@RequiredArgsConstructor
public class ScheduleAssignmentController {
    private static final int DAILY_MINUTES = 7 * 60;
    private static final int DAILY_CUSTOMERS = 3;

    private final CustomerRepository customers;
    private final EmployeeRepository employees;
    private final EmployeeAbsenceRepository absences;
    private final VisitAssignmentRepository assignments;

    @GetMapping
    @Transactional(readOnly = true)
    public List<AssignmentResponse> listAssignments() {
        return assignments.findAll().stream()
                .map(assignment -> new AssignmentResponse(assignment.getVisitDate(),
                        assignment.getCustomer().getCustomerId(), assignment.getEmployee().getEmployeeId()))
                .toList();
    }

    @PutMapping("/{date}/{customerId}")
    @Transactional(isolation = Isolation.READ_COMMITTED)
    public AssignmentResponse assignCleaner(
            @PathVariable("date") @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
            @PathVariable("customerId") Integer customerId, @RequestBody AssignmentRequest request) {
        CustomerEntity customer = customers.findByCustomerId(customerId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Customer not found"));
        VisitAssignmentEntity current = assignments.findByCustomerCustomerIdAndVisitDate(customerId, date).orElse(null);
        Integer employeeId = request.employeeId();
        if (employeeId == null) {
            if (current != null) assignments.delete(current);
            return new AssignmentResponse(date, customerId, null);
        }

        long requestedMinutes = visitMinutes(customer, date);
        if (requestedMinutes == 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "This customer has no visit on that date.");
        }

        // Hold the employee lock until the capacity check and assignment have both committed.
        EmployeeEntity employee = employees.findByEmployeeId(employeeId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Cleaner not found"));
        if (absences.countOnDate(employeeId, date) > 0) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "This cleaner is marked absent on that date.");
        }

        int assignedCustomers = 0;
        long assignedMinutes = 0;
        for (VisitAssignmentEntity assignment : assignments.findAllByEmployeeEmployeeIdAndVisitDate(employeeId, date)) {
            CustomerEntity assignedCustomer = assignment.getCustomer();
            if (assignedCustomer.getCustomerId().equals(customerId)) continue;
            long minutes = visitMinutes(assignedCustomer, date);
            if (minutes > 0) {
                assignedCustomers++;
                assignedMinutes += minutes;
            }
        }
        if (assignedCustomers >= DAILY_CUSTOMERS) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "This cleaner already has 3 customers that day.");
        }
        if (assignedMinutes + requestedMinutes > DAILY_MINUTES) {
            long remaining = Math.max(0, DAILY_MINUTES - assignedMinutes);
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "This cleaner has " + remaining + " minutes left. This customer needs " + requestedMinutes + " minutes.");
        }

        if (current == null) {
            assignments.save(new VisitAssignmentEntity(customer, date, employee));
        } else {
            current.setEmployee(employee);
        }
        return new AssignmentResponse(date, customerId, employeeId);
    }

    private static long visitMinutes(CustomerEntity customer, LocalDate date) {
        long minutes = customer.getExtraVisits().stream().filter(visit -> visit.getVisitDate().equals(date))
                .mapToLong(ExtraCleaningVisitEntity::getDurationMinutes).sum();
        LocalDate startsOn = customer.getRegularCleaningStartsOn();
        Integer repeat = customer.getRepeatEveryWeeks();
        if (startsOn != null && repeat != null && repeat > 0 && !Boolean.TRUE.equals(customer.getRegularCleaningPaused())) {
            long elapsedDays = ChronoUnit.DAYS.between(startsOn, date);
            if (elapsedDays >= 0 && elapsedDays % (7L * repeat) == 0) {
                minutes += customer.regularCleaningDurationMinutes();
            }
        }
        return minutes;
    }

    @ExceptionHandler(ResponseStatusException.class)
    public ProblemDetail assignmentError(ResponseStatusException error) {
        return error.getBody();
    }

    public record AssignmentRequest(Integer employeeId) {}

    public record AssignmentResponse(LocalDate date, Integer customerId, Integer employeeId) {}
}
