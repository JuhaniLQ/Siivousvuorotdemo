package fi.juhani.siivousvuorot.controller;

import fi.juhani.siivousvuorot.entity.CustomerEntity;
import fi.juhani.siivousvuorot.entity.EmployeeAbsenceEntity;
import fi.juhani.siivousvuorot.entity.EmployeeEntity;
import fi.juhani.siivousvuorot.entity.EmployeeEntity.TransportMode;
import fi.juhani.siivousvuorot.entity.ExtraCleaningVisitEntity;
import fi.juhani.siivousvuorot.entity.RegularCleaningPlan;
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
import java.util.ArrayList;
import java.util.Map;
import java.util.Objects;
import java.util.stream.Collectors;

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
        return toEmployeeResponse(employees.save(employee), List.of());
    }

    @GetMapping("/employees")
    @Transactional(readOnly = true)
    public List<EmployeeResponse> listEmployees() {
        Map<Integer, List<AbsenceResponse>> upcoming = employeeAbsences
                .findAllByEndDateGreaterThanEqualOrderByStartDateAscAbsenceIdAsc(today()).stream()
                .map(SchedulerDirectoryController::toAbsenceResponse)
                .collect(Collectors.groupingBy(AbsenceResponse::employeeId));
        return employees.findAll(Sort.by("employeeId")).stream()
                .map(employee -> toEmployeeResponse(employee, upcoming.getOrDefault(employee.getEmployeeId(), List.of())))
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
    @Transactional
    public EmployeeResponse updateEmployeeAddress(@PathVariable("employeeId") Integer employeeId,
                                                  @RequestBody EmployeeAddressRequest request) {
        EmployeeEntity employee = findEmployee(employeeId);
        setEmployeeAddress(employee, request.streetAddress(), request.postalCode(), request.city());
        List<AbsenceResponse> upcoming = employeeAbsences
                .findAllByEmployeeEmployeeIdAndEndDateGreaterThanEqualOrderByStartDateAscAbsenceIdAsc(employeeId, today())
                .stream().map(SchedulerDirectoryController::toAbsenceResponse).toList();
        return toEmployeeResponse(employee, upcoming);
    }

    @PostMapping(path = "/employees/{employeeId}/absences", consumes = MediaType.APPLICATION_JSON_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public AbsenceResponse createAbsence(@PathVariable("employeeId") Integer employeeId,
                                         @RequestBody AbsenceRequest request) {
        LocalDate startDate = request.startDate();
        LocalDate endDate = request.endDate();
        if (startDate == null || endDate == null || endDate.isBefore(startDate)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Provide startDate and endDate on or after startDate");
        }
        EmployeeEntity employee = employees.findByEmployeeId(employeeId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Employee not found"));
        EmployeeAbsenceEntity absence = mergeAbsence(employee, startDate, endDate, optionalText("reason", request.reason()));
        LocalDate today = today();
        if (!absence.getEndDate().isBefore(today)) {
            LocalDate clearFrom = absence.getStartDate().isBefore(today) ? today : absence.getStartDate();
            assignments.clearEmployeeAssignments(employee, clearFrom, absence.getEndDate());
        }
        return toAbsenceResponse(absence);
    }

    private EmployeeAbsenceEntity mergeAbsence(EmployeeEntity employee, LocalDate startDate, LocalDate endDate, String reason) {
        List<EmployeeAbsenceEntity> overlapping;
        LocalDate previousStart;
        LocalDate previousEnd;
        do {
            previousStart = startDate;
            previousEnd = endDate;
            overlapping = employeeAbsences.findOverlapping(employee, startDate.minusDays(1), endDate.plusDays(1));
            for (EmployeeAbsenceEntity existing : overlapping) {
                if (existing.getStartDate().isBefore(startDate)) startDate = existing.getStartDate();
                if (existing.getEndDate().isAfter(endDate)) endDate = existing.getEndDate();
            }
        } while (!previousStart.equals(startDate) || !previousEnd.equals(endDate));

        if (overlapping.isEmpty()) {
            return employeeAbsences.save(new EmployeeAbsenceEntity(employee, startDate, endDate, reason));
        }
        EmployeeAbsenceEntity retained = overlapping.getFirst();
        String mergedReason = reason != null ? reason : overlapping.stream()
                .map(EmployeeAbsenceEntity::getReason).filter(Objects::nonNull).findFirst().orElse(null);
        retained.updateRange(startDate, endDate, mergedReason);
        employeeAbsences.deleteAll(overlapping.subList(1, overlapping.size()));
        return retained;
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
            customer.setInitialCleaningPlan(validateRegularCleaning(request.regularCleaning(), 120));
        }
        return toCustomerResponse(customers.save(customer));
    }

    @GetMapping("/customers")
    @Transactional(readOnly = true)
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
        LocalDate effectiveFrom = request.effectiveFrom() == null ? request.startsOn() : request.effectiveFrom();
        requireCurrentOrFuture(effectiveFrom);
        RegularCleaningPlan current = customer.cleaningPlanOn(effectiveFrom);
        RegularCleaningPlan plan = validateRegularCleaning(request, current == null ? 120 : current.getDurationMinutes());
        if (plan.getStartsOn().isBefore(effectiveFrom)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "First visit must be on or after the effective date.");
        }
        customer.getCleaningPlans().put(effectiveFrom, plan);
        assignments.deleteAll(assignments.findAllByCustomerCustomerIdAndVisitDateGreaterThanEqual(customerId, effectiveFrom)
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
        requireCurrentOrFuture(originalDate);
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
        requireCurrentOrFuture(visit.getVisitDate());
        extraVisits.delete(visit);
        removeAssignmentIfUnneeded(customer, visit.getVisitDate());
    }

    @DeleteMapping("/customers/{customerId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Transactional
    public void deleteCustomer(@PathVariable("customerId") Integer customerId) {
        customers.delete(findCustomer(customerId));
    }

    private static EmployeeResponse toEmployeeResponse(EmployeeEntity employee, List<AbsenceResponse> absences) {
        return new EmployeeResponse(employee.getEmployeeId(), employee.getName(),
                employee.getPhone(), employee.getTransportMode(),
                employee.getStreetAddress(), employee.getPostalCode(), employee.getCity(), combinedAbsences(absences));
    }

    private static List<AbsenceResponse> combinedAbsences(List<AbsenceResponse> absences) {
        List<AbsenceResponse> combined = new ArrayList<>();
        for (AbsenceResponse next : absences) {
            AbsenceResponse previous = combined.isEmpty() ? null : combined.getLast();
            if (previous == null || next.startDate().isAfter(previous.endDate().plusDays(1))) {
                combined.add(next);
            } else {
                LocalDate end = next.endDate().isAfter(previous.endDate()) ? next.endDate() : previous.endDate();
                String reason = previous.reason() == null ? next.reason() : previous.reason();
                combined.set(combined.size() - 1, new AbsenceResponse(
                        previous.absenceId(), previous.employeeId(), previous.startDate(), end, reason));
            }
        }
        return combined;
    }

    private static AbsenceResponse toAbsenceResponse(EmployeeAbsenceEntity absence) {
        return new AbsenceResponse(absence.getAbsenceId(), absence.getEmployee().getEmployeeId(),
                absence.getStartDate(), absence.getEndDate(), absence.getReason());
    }

    private static CustomerResponse toCustomerResponse(CustomerEntity customer) {
        EmployeeEntity regularEmployee = customer.getRegularEmployee();
        List<RegularCleaning> plans = new ArrayList<>();
        RegularCleaningPlan initial = customer.initialCleaningPlan();
        if (initial != null) plans.add(toRegularCleaning(initial, null));
        customer.getCleaningPlans().entrySet().stream().sorted(Map.Entry.comparingByKey())
                .forEach(entry -> plans.add(toRegularCleaning(entry.getValue(), entry.getKey())));
        RegularCleaning regularCleaning = plans.isEmpty() ? null : plans.getLast();
        return new CustomerResponse(customer.getCustomerId(), customer.getName(), customer.getPhone(),
                customer.getStreetAddress(), customer.getPostalCode(), customer.getCity(),
                regularEmployee == null ? null : regularEmployee.getEmployeeId(), customer.getCleaningInstructions(),
                regularCleaning, plans, customer.getExtraVisits().stream()
                        .map(SchedulerDirectoryController::toExtraVisitResponse).toList());
    }

    private static ExtraVisitResponse toExtraVisitResponse(ExtraCleaningVisitEntity visit) {
        return new ExtraVisitResponse(visit.getVisitId(), visit.getVisitDate(), visit.getDurationMinutes());
    }

    private static RegularCleaning toRegularCleaning(RegularCleaningPlan plan, LocalDate effectiveFrom) {
        return new RegularCleaning(plan.getStartsOn(), plan.getRepeatEveryWeeks(), plan.isPaused(),
                plan.getDurationMinutes(), effectiveFrom);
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
        requireCurrentOrFuture(request.visitDate());
    }

    private static void requireCurrentOrFuture(LocalDate date) {
        if (date == null || date.isBefore(today())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Choose today or a future date.");
        }
    }

    private static LocalDate today() {
        return LocalDate.now(ZoneId.of("Europe/Helsinki"));
    }

    private EmployeeEntity resolveRegularEmployee(Integer employeeId) {
        return employeeId == null ? null : employees.findById(employeeId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST,
                        "regularEmployeeId must refer to an existing employee"));
    }

    private static RegularCleaningPlan validateRegularCleaning(RegularCleaning request, int defaultDuration) {
        Integer interval = request.repeatEveryWeeks();
        if (request.startsOn() == null || interval == null || (interval != 1 && interval != 2 && interval != 4)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Provide startsOn and repeatEveryWeeks of 1, 2 or 4");
        }
        Integer duration = request.durationMinutes();
        if (duration != null && duration <= 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "durationMinutes must be positive");
        }
        return new RegularCleaningPlan(request.startsOn(), interval, Boolean.TRUE.equals(request.paused()),
                duration == null ? defaultDuration : duration);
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
                                   TransportMode transportMode, String streetAddress, String postalCode, String city,
                                   List<AbsenceResponse> absences) {}

    public record EmployeeAddressRequest(String streetAddress, String postalCode, String city) {}

    public record AbsenceRequest(LocalDate startDate, LocalDate endDate, String reason) {}

    public record AbsenceResponse(Integer absenceId, Integer employeeId, LocalDate startDate, LocalDate endDate,
                                  String reason) {}

    public record EmployeeAvailability(Integer employeeId, LocalDate date, boolean available) {}

    public record CustomerRequest(String name, String phone, String streetAddress, String postalCode, String city,
                                  Integer regularEmployeeId, String cleaningInstructions, RegularCleaning regularCleaning) {}

    public record CustomerResponse(Integer customerId, String name, String phone, String streetAddress,
                                   String postalCode, String city, Integer regularEmployeeId,
                                   String cleaningInstructions, RegularCleaning regularCleaning, List<RegularCleaning> regularCleaningPlans,
                                   List<ExtraVisitResponse> extraVisits) {}

    public record RegularCleaning(LocalDate startsOn, Integer repeatEveryWeeks, Boolean paused, Integer durationMinutes,
                                  LocalDate effectiveFrom) {}

    public record RegularCleanerRequest(Integer regularEmployeeId) {}

    public record ExtraVisitRequest(LocalDate visitDate, Integer durationMinutes) {}

    public record ExtraVisitResponse(Integer visitId, LocalDate visitDate, int durationMinutes) {}
}
