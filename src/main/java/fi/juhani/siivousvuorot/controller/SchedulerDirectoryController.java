package fi.juhani.siivousvuorot.controller;

import fi.juhani.siivousvuorot.entity.CustomerEntity;
import fi.juhani.siivousvuorot.entity.EmployeeAbsenceEntity;
import fi.juhani.siivousvuorot.entity.EmployeeEntity;
import fi.juhani.siivousvuorot.entity.EmployeeEntity.TransportMode;
import fi.juhani.siivousvuorot.repository.CustomerRepository;
import fi.juhani.siivousvuorot.repository.EmployeeAbsenceRepository;
import fi.juhani.siivousvuorot.repository.EmployeeRepository;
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
import java.util.List;
import java.util.Objects;

@RestController
@RequiredArgsConstructor
public class SchedulerDirectoryController {
    private final EmployeeRepository employees;
    private final CustomerRepository customers;
    private final EmployeeAbsenceRepository employeeAbsences;

    @PostMapping(path = "/employees", consumes = MediaType.APPLICATION_JSON_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    public EmployeeResponse createEmployee(@RequestBody EmployeeRequest request) {
        EmployeeEntity employee = new EmployeeEntity(
                required("firstName", request.firstName()),
                required("lastName", request.lastName()),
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
        Integer regularEmployeeId = request.regularEmployeeId();
        EmployeeEntity regularEmployee = regularEmployeeId == null ? null : employees.findById(regularEmployeeId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST,
                        "regularEmployeeId must refer to an existing employee"));

        CustomerEntity customer = customers.save(new CustomerEntity(
                required("name", request.name()),
                required("phone", request.phone()),
                required("streetAddress", request.streetAddress()),
                required("postalCode", request.postalCode()),
                required("city", request.city()),
                regularEmployee,
                Objects.requireNonNullElse(request.cleaningInstructions(), "")));
        return toCustomerResponse(customer);
    }

    @GetMapping("/customers")
    public List<CustomerResponse> listCustomers() {
        return customers.findAll(Sort.by("customerId")).stream()
                .map(SchedulerDirectoryController::toCustomerResponse)
                .toList();
    }

    @DeleteMapping("/customers/{customerId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Transactional
    public void deleteCustomer(@PathVariable("customerId") Integer customerId) {
        CustomerEntity customer = customers.findById(customerId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Customer not found"));
        customers.delete(customer);
    }

    private static EmployeeResponse toEmployeeResponse(EmployeeEntity employee) {
        return new EmployeeResponse(employee.getEmployeeId(), employee.getFirstName(), employee.getLastName(),
                employee.getPhone(), employee.getTransportMode(),
                employee.getStreetAddress(), employee.getPostalCode(), employee.getCity());
    }

    private static CustomerResponse toCustomerResponse(CustomerEntity customer) {
        EmployeeEntity regularEmployee = customer.getRegularEmployee();
        return new CustomerResponse(customer.getCustomerId(), customer.getName(), customer.getPhone(),
                customer.getStreetAddress(), customer.getPostalCode(), customer.getCity(),
                regularEmployee == null ? null : regularEmployee.getEmployeeId(), customer.getCleaningInstructions());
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

    public record EmployeeRequest(String firstName, String lastName, String phone, TransportMode transportMode,
                                  String streetAddress, String postalCode, String city) {}

    public record EmployeeResponse(Integer employeeId, String firstName, String lastName, String phone,
                                   TransportMode transportMode, String streetAddress, String postalCode, String city) {}

    public record EmployeeAddressRequest(String streetAddress, String postalCode, String city) {}

    public record AbsenceRequest(LocalDate startDate, LocalDate endDate, String reason) {}

    public record AbsenceResponse(Integer absenceId, Integer employeeId, LocalDate startDate, LocalDate endDate,
                                  String reason) {}

    public record EmployeeAvailability(Integer employeeId, LocalDate date, boolean available) {}

    public record CustomerRequest(String name, String phone, String streetAddress, String postalCode, String city,
                                  Integer regularEmployeeId, String cleaningInstructions) {}

    public record CustomerResponse(Integer customerId, String name, String phone, String streetAddress,
                                   String postalCode, String city, Integer regularEmployeeId,
                                   String cleaningInstructions) {}
}
