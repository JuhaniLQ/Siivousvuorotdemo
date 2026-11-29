package fi.juhani.siivousvuorot.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Entity
@Table(name = "customers", options = "AUTO_INCREMENT=101")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class CustomerEntity {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Integer customerId;

    @Column(nullable = false)
    private String name;

    @Column(nullable = false)
    private String phone;

    @Column(nullable = false)
    private String streetAddress;

    @Column(nullable = false)
    private String postalCode;

    @Column(nullable = false)
    private String city;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "regular_employee_id")
    private EmployeeEntity regularEmployee;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String cleaningInstructions;

    public CustomerEntity(String name, String phone, String streetAddress, String postalCode, String city,
                          EmployeeEntity regularEmployee, String cleaningInstructions) {
        this.name = name;
        this.phone = phone;
        this.streetAddress = streetAddress;
        this.postalCode = postalCode;
        this.city = city;
        this.regularEmployee = regularEmployee;
        this.cleaningInstructions = cleaningInstructions;
    }
}
