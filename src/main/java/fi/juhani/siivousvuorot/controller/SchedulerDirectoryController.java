package fi.juhani.siivousvuorot.controller;

import fi.juhani.siivousvuorot.entity.CustomerEntity;
import fi.juhani.siivousvuorot.entity.EmployeeEntity;
import fi.juhani.siivousvuorot.entity.EmployeeEntity.TransportMode;
import fi.juhani.siivousvuorot.repository.CustomerRepository;
import fi.juhani.siivousvuorot.repository.EmployeeRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.util.StringUtils;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Objects;

@RestController
@RequiredArgsConstructor
public class SchedulerDirectoryController {
    private final EmployeeRepository employees;
    private final CustomerRepository customers;

    @PostMapping(path = "/employees", consumes = MediaType.APPLICATION_JSON_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    public EmployeeResponse createEmployee(@RequestBody EmployeeRequest request) {
        EmployeeEntity employee = employees.save(new EmployeeEntity(
                required("firstName", request.firstName()),
                required("lastName", request.lastName()),
                required("phone", request.phone()),
                request.transportMode()));
        return toEmployeeResponse(employee);
    }

    @GetMapping("/employees")
    public List<EmployeeResponse> listEmployees() {
        return employees.findAll(Sort.by("employeeId")).stream()
                .map(SchedulerDirectoryController::toEmployeeResponse)
                .toList();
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

    private static EmployeeResponse toEmployeeResponse(EmployeeEntity employee) {
        return new EmployeeResponse(employee.getEmployeeId(), employee.getFirstName(), employee.getLastName(),
                employee.getPhone(), employee.getTransportMode());
    }

    private static CustomerResponse toCustomerResponse(CustomerEntity customer) {
        EmployeeEntity regularEmployee = customer.getRegularEmployee();
        return new CustomerResponse(customer.getCustomerId(), customer.getName(), customer.getPhone(),
                customer.getStreetAddress(), customer.getPostalCode(), customer.getCity(),
                regularEmployee == null ? null : regularEmployee.getEmployeeId(), customer.getCleaningInstructions());
    }

    private static String required(String field, String value) {
        if (!StringUtils.hasText(value)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, field + " is required");
        }
        String trimmed = value.strip();
        if (trimmed.length() > 255) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, field + " must be at most 255 characters");
        }
        return trimmed;
    }

    public record EmployeeRequest(String firstName, String lastName, String phone, TransportMode transportMode) {}

    public record EmployeeResponse(Integer employeeId, String firstName, String lastName, String phone,
                                   TransportMode transportMode) {}

    public record CustomerRequest(String name, String phone, String streetAddress, String postalCode, String city,
                                  Integer regularEmployeeId, String cleaningInstructions) {}

    public record CustomerResponse(Integer customerId, String name, String phone, String streetAddress,
                                   String postalCode, String city, Integer regularEmployeeId,
                                   String cleaningInstructions) {}
}
