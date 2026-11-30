package fi.juhani.siivousvuorot.controller;

import fi.juhani.siivousvuorot.entity.CustomerEntity;
import fi.juhani.siivousvuorot.entity.EmployeeAbsenceEntity;
import fi.juhani.siivousvuorot.entity.EmployeeEntity;
import fi.juhani.siivousvuorot.entity.EmployeeEntity.TransportMode;
import fi.juhani.siivousvuorot.entity.ExtraCleaningVisitEntity;
import fi.juhani.siivousvuorot.repository.CustomerRepository;
import fi.juhani.siivousvuorot.repository.EmployeeAbsenceRepository;
import fi.juhani.siivousvuorot.repository.EmployeeRepository;
import fi.juhani.siivousvuorot.repository.ExtraCleaningVisitRepository;
import fi.juhani.siivousvuorot.repository.VisitAssignmentRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Sort;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.Objects;

@RestController
@RequiredArgsConstructor
public class SchedulerDirectoryController {
    private final EmployeeRepository employees;
    private final CustomerRepository customers;
    private final EmployeeAbsenceRepository employeeAbsences;
    private final ExtraCleaningVisitRepository extraVisits;
    private final VisitAssignmentRepository assignments;

    @PostMapping(path = "/employees", consumes = MediaType.APPLICATION_JSON_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    public EmployeeResponse createEmployee(@RequestBody EmployeeRequest request) {
        EmployeeEntity employee = new EmployeeEntity(
                required("name", request.name()),
                required("phone", request.phone()),
                request.transportMode());
        setEmployeeAddress(employee, request.streetAddress(), request.postalCode(), request.city());
        return toEmployeeResponse(employees.save(employee));
    }

    @GetMapping("/employees")
    public List<EmployeeResponse> listEmployees() {
        return employees.findAll(Sort.by("employeeId")).stream()
                .map(SchedulerDirectoryController::toEmployeeResponse)
                .toList();
    }

    @DeleteMapping("/employees/{employeeId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Transactional
    public void deleteEmployee(@PathVariable("employeeId") Integer employeeId) {
        EmployeeEntity employee = findEmployee(employeeId);
        customers.clearRegularEmployee(employee);
        employeeAbsences.deleteForEmployee(employee);
        employees.delete(employee);
    }

    @PutMapping(path = "/employees/{employeeId}/address", consumes = MediaType.APPLICATION_JSON_VALUE)
    public EmployeeResponse updateEmployeeAddress(@PathVariable("employeeId") Integer employeeId,
                                                  @RequestBody EmployeeAddressRequest request) {
        EmployeeEntity employee = findEmployee(employeeId);
        setEmployeeAddress(employee, request.streetAddress(), request.postalCode(), request.city());
        return toEmployeeResponse(employees.save(employee));
    }

    @PostMapping(path = "/employees/{employeeId}/absences", consumes = MediaType.APPLICATION_JSON_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    public AbsenceResponse createAbsence(@PathVariable("employeeId") Integer employeeId,
                                         @RequestBody AbsenceRequest request) {
        LocalDate startDate = request.startDate();
        LocalDate endDate = request.endDate();
        if (startDate == null || endDate == null || endDate.isBefore(startDate)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Provide startDate and endDate on or after startDate");
        }
        EmployeeAbsenceEntity absence = employeeAbsences.save(new EmployeeAbsenceEntity(
                findEmployee(employeeId), startDate, endDate, optionalText("reason", request.reason())));
        return new AbsenceResponse(absence.getAbsenceId(), employeeId, startDate, endDate, absence.getReason());
    }

    @GetMapping("/employees/{employeeId}/availability")
    public EmployeeAvailability employeeAvailability(
            @PathVariable("employeeId") Integer employeeId,
            @RequestParam("date") @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date) {
        if (!employees.existsById(employeeId)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Employee not found");
        }
        return new EmployeeAvailability(employeeId, date, employeeAbsences.countOnDate(employeeId, date) == 0);
    }

    @PostMapping(path = "/customers", consumes = MediaType.APPLICATION_JSON_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    public CustomerResponse createCustomer(@RequestBody CustomerRequest request) {
        CustomerEntity customer = new CustomerEntity(
                required("name", request.name()),
                required("phone", request.phone()),
                required("streetAddress", request.streetAddress()),
                required("postalCode", request.postalCode()),
                required("city", request.city()),
                resolveRegularEmployee(request.regularEmployeeId()),
                Objects.requireNonNullElse(request.cleaningInstructions(), ""));
        if (request.regularCleaning() != null) {
            setRegularCleaning(customer, request.regularCleaning());
        }
        return toCustomerResponse(customers.save(customer));
    }

    @GetMapping("/customers")
    public List<CustomerResponse> listCustomers() {
        return customers.findAll(Sort.by("customerId")).stream()
                .map(SchedulerDirectoryController::toCustomerResponse)
                .toList();
    }

    @PutMapping(path = "/customers/{customerId}/regular-cleaner", consumes = MediaType.APPLICATION_JSON_VALUE)
    @Transactional
    public CustomerResponse updateRegularCleaner(@PathVariable("customerId") Integer customerId,
                                                  @RequestBody RegularCleanerRequest request) {
        CustomerEntity customer = findCustomer(customerId);
        customer.setRegularEmployee(resolveRegularEmployee(request.regularEmployeeId()));
        return toCustomerResponse(customer);
    }

    @PutMapping(path = "/customers/{customerId}/regular-cleaning", consumes = MediaType.APPLICATION_JSON_VALUE)
    @Transactional
    public CustomerResponse updateRegularCleaning(@PathVariable("customerId") Integer customerId,
                                                   @RequestBody RegularCleaning request) {
        CustomerEntity customer = lockCustomer(customerId);
        setRegularCleaning(customer, request);
        LocalDate today = LocalDate.now(ZoneId.of("Europe/Helsinki"));
        assignments.deleteAll(assignments.findAllByCustomerCustomerIdAndVisitDateGreaterThanEqual(customerId, today)
                .stream().filter(assignment -> !hasVisitOn(customer, assignment.getVisitDate())).toList());
        return toCustomerResponse(customer);
    }

    @PostMapping(path = "/customers/{customerId}/extra-visits", consumes = MediaType.APPLICATION_JSON_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public ExtraVisitResponse createExtraVisit(@PathVariable("customerId") Integer customerId,
                                                @RequestBody ExtraVisitRequest request) {
        validateExtraVisit(request);
        ExtraCleaningVisitEntity visit = extraVisits.save(new ExtraCleaningVisitEntity(
                lockCustomer(customerId), request.visitDate(), request.durationMinutes()));
        return toExtraVisitResponse(visit);
    }

    @PutMapping(path = "/customers/{customerId}/extra-visits/{visitId}", consumes = MediaType.APPLICATION_JSON_VALUE)
    @Transactional
    public ExtraVisitResponse updateExtraVisit(@PathVariable("customerId") Integer customerId,
                                                @PathVariable("visitId") Integer visitId,
                                                @RequestBody ExtraVisitRequest request) {
        validateExtraVisit(request);
        CustomerEntity customer = lockCustomer(customerId);
        ExtraCleaningVisitEntity visit = findExtraVisit(customerId, visitId);
        LocalDate originalDate = visit.getVisitDate();
        visit.reschedule(request.visitDate(), request.durationMinutes());
        if (!originalDate.equals(visit.getVisitDate())) removeAssignmentIfUnneeded(customer, originalDate);
        return toExtraVisitResponse(visit);
    }

    @DeleteMapping("/customers/{customerId}/extra-visits/{visitId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Transactional
    public void cancelExtraVisit(@PathVariable("customerId") Integer customerId, @PathVariable("visitId") Integer visitId) {
        CustomerEntity customer = lockCustomer(customerId);
        ExtraCleaningVisitEntity visit = findExtraVisit(customerId, visitId);
        extraVisits.delete(visit);
        removeAssignmentIfUnneeded(customer, visit.getVisitDate());
    }

    @DeleteMapping("/customers/{customerId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Transactional
    public void deleteCustomer(@PathVariable("customerId") Integer customerId) {
        customers.delete(findCustomer(customerId));
    }

    private static EmployeeResponse toEmployeeResponse(EmployeeEntity employee) {
        return new EmployeeResponse(employee.getEmployeeId(), employee.getName(),
                employee.getPhone(), employee.getTransportMode(),
                employee.getStreetAddress(), employee.getPostalCode(), employee.getCity());
    }

    private static CustomerResponse toCustomerResponse(CustomerEntity customer) {
        EmployeeEntity regularEmployee = customer.getRegularEmployee();
        RegularCleaning regularCleaning = customer.getRegularCleaningStartsOn() == null ? null
                : new RegularCleaning(customer.getRegularCleaningStartsOn(), customer.getRepeatEveryWeeks(),
                        Boolean.TRUE.equals(customer.getRegularCleaningPaused()), customer.regularCleaningDurationMinutes());
        return new CustomerResponse(customer.getCustomerId(), customer.getName(), customer.getPhone(),
                customer.getStreetAddress(), customer.getPostalCode(), customer.getCity(),
                regularEmployee == null ? null : regularEmployee.getEmployeeId(), customer.getCleaningInstructions(),
                regularCleaning, customer.getExtraVisits().stream()
                        .map(SchedulerDirectoryController::toExtraVisitResponse).toList());
    }

    private static ExtraVisitResponse toExtraVisitResponse(ExtraCleaningVisitEntity visit) {
        return new ExtraVisitResponse(visit.getVisitId(), visit.getVisitDate(), visit.getDurationMinutes());
    }

    private CustomerEntity findCustomer(Integer customerId) {
        return customers.findById(customerId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Customer not found"));
    }

    private CustomerEntity lockCustomer(Integer customerId) {
        return customers.findByCustomerId(customerId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Customer not found"));
    }

    private ExtraCleaningVisitEntity findExtraVisit(Integer customerId, Integer visitId) {
        return extraVisits.findByVisitIdAndCustomerCustomerId(visitId, customerId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Extra visit not found"));
    }

    private boolean hasVisitOn(CustomerEntity customer, LocalDate date) {
        return customer.hasRegularVisitOn(date) || extraVisits.existsByCustomerCustomerIdAndVisitDate(customer.getCustomerId(), date);
    }

    private void removeAssignmentIfUnneeded(CustomerEntity customer, LocalDate date) {
        if (!hasVisitOn(customer, date)) {
            assignments.findByCustomerCustomerIdAndVisitDate(customer.getCustomerId(), date).ifPresent(assignments::delete);
        }
    }

    private static void validateExtraVisit(ExtraVisitRequest request) {
        if (request.visitDate() == null || request.durationMinutes() == null
                || request.durationMinutes() <= 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Provide visitDate and a positive durationMinutes");
        }
    }

    private EmployeeEntity resolveRegularEmployee(Integer employeeId) {
        return employeeId == null ? null : employees.findById(employeeId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST,
                        "regularEmployeeId must refer to an existing employee"));
    }

    private static void setRegularCleaning(CustomerEntity customer, RegularCleaning request) {
        Integer interval = request.repeatEveryWeeks();
        if (request.startsOn() == null || interval == null || (interval != 1 && interval != 2 && interval != 4)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Provide startsOn and repeatEveryWeeks of 1, 2 or 4");
        }
        Integer duration = request.durationMinutes();
        if (duration != null && duration <= 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "durationMinutes must be positive");
        }
        customer.setRegularCleaning(request.startsOn(), interval, Boolean.TRUE.equals(request.paused()),
                duration == null ? customer.getRegularCleaningDurationMinutes() : duration);
    }

    private EmployeeEntity findEmployee(Integer employeeId) {
        return employees.findById(employeeId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Employee not found"));
    }

    private static void setEmployeeAddress(EmployeeEntity employee, String streetAddress, String postalCode, String city) {
        employee.updateAddress(optionalText("streetAddress", streetAddress),
                optionalText("postalCode", postalCode), optionalText("city", city));
    }

    private static String required(String field, String value) {
        String trimmed = optionalText(field, value);
        if (trimmed == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, field + " is required");
        }
        return trimmed;
    }

    private static String optionalText(String field, String value) {
        if (!StringUtils.hasText(value)) {
            return null;
        }
        String trimmed = value.strip();
        if (trimmed.length() > 255) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, field + " must be at most 255 characters");
        }
        return trimmed;
    }

    public record EmployeeRequest(String name, String phone, TransportMode transportMode,
                                  String streetAddress, String postalCode, String city) {}

    public record EmployeeResponse(Integer employeeId, String name, String phone,
                                   TransportMode transportMode, String streetAddress, String postalCode, String city) {}

    public record EmployeeAddressRequest(String streetAddress, String postalCode, String city) {}

    public record AbsenceRequest(LocalDate startDate, LocalDate endDate, String reason) {}

    public record AbsenceResponse(Integer absenceId, Integer employeeId, LocalDate startDate, LocalDate endDate,
                                  String reason) {}

    public record EmployeeAvailability(Integer employeeId, LocalDate date, boolean available) {}

    public record CustomerRequest(String name, String phone, String streetAddress, String postalCode, String city,
                                  Integer regularEmployeeId, String cleaningInstructions, RegularCleaning regularCleaning) {}

    public record CustomerResponse(Integer customerId, String name, String phone, String streetAddress,
                                   String postalCode, String city, Integer regularEmployeeId,
                                   String cleaningInstructions, RegularCleaning regularCleaning,
                                   List<ExtraVisitResponse> extraVisits) {}

    public record RegularCleaning(LocalDate startsOn, Integer repeatEveryWeeks, Boolean paused, Integer durationMinutes) {}

    public record RegularCleanerRequest(Integer regularEmployeeId) {}

    public record ExtraVisitRequest(LocalDate visitDate, Integer durationMinutes) {}

    public record ExtraVisitResponse(Integer visitId, LocalDate visitDate, int durationMinutes) {}
}
