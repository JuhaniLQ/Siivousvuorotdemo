package fi.juhani.siivousvuorot.controller;

import fi.juhani.siivousvuorot.entity.CustomerEntity;
import fi.juhani.siivousvuorot.entity.EmployeeEntity;
import fi.juhani.siivousvuorot.entity.ExtraCleaningVisitEntity;
import fi.juhani.siivousvuorot.entity.RegularCleaningPlan;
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
import java.time.ZoneId;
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
        return assignments.findVisibleAssignments(today()).stream()
                .map(assignment -> new AssignmentResponse(assignment.getVisitDate(),
                        assignment.getCustomer().getCustomerId(), assignment.getEmployee().getEmployeeId(), false))
                .toList();
    }

    @DeleteMapping("/{date}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Transactional
    public void resetAssignments(@PathVariable("date") @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date) {
        assignments.clearDate(date);
    }

    @PutMapping("/{date}/{customerId}")
    @Transactional(isolation = Isolation.READ_COMMITTED)
    public AssignmentResponse assignCleaner(
            @PathVariable("date") @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
            @PathVariable("customerId") Integer customerId,
            @RequestParam(name = "onlyIfUnassigned", defaultValue = "false") boolean onlyIfUnassigned,
            @RequestBody AssignmentRequest request) {
        CustomerEntity customer = customers.findByCustomerId(customerId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Customer not found"));
        VisitAssignmentEntity current = assignments.findByCustomerCustomerIdAndVisitDate(customerId, date).orElse(null);
        if (onlyIfUnassigned && current != null
                && (date.isBefore(today()) || absences.countOnDate(current.getEmployee().getEmployeeId(), date) == 0)) {
            return new AssignmentResponse(date, customerId, current.getEmployee().getEmployeeId(), true);
        }
        Integer employeeId = request.employeeId();
        if (employeeId == null) {
            if (current != null) assignments.delete(current);
            return new AssignmentResponse(date, customerId, null, false);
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
        return new AssignmentResponse(date, customerId, employeeId, false);
    }

    private static LocalDate today() {
        return LocalDate.now(ZoneId.of("Europe/Helsinki"));
    }

    private static long visitMinutes(CustomerEntity customer, LocalDate date) {
        long minutes = customer.getExtraVisits().stream().filter(visit -> visit.getVisitDate().equals(date))
                .mapToLong(ExtraCleaningVisitEntity::getDurationMinutes).sum();
        RegularCleaningPlan plan = customer.cleaningPlanOn(date);
        return plan != null && plan.hasVisitOn(date) ? minutes + plan.getDurationMinutes() : minutes;
    }

    @ExceptionHandler(ResponseStatusException.class)
    public ProblemDetail assignmentError(ResponseStatusException error) {
        return error.getBody();
    }

    public record AssignmentRequest(Integer employeeId) {}

    public record AssignmentResponse(LocalDate date, Integer customerId, Integer employeeId, boolean alreadyAssigned) {}
}
