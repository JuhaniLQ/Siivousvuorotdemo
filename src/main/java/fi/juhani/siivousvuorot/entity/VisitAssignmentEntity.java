package fi.juhani.siivousvuorot.entity;

import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.OnDelete;
import org.hibernate.annotations.OnDeleteAction;

import java.time.LocalDate;

@Entity
@Table(name = "visit_assignments", uniqueConstraints = @UniqueConstraint(columnNames = {"customer_id", "visit_date"}))
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class VisitAssignmentEntity {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Integer id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "customer_id", nullable = false)
    @OnDelete(action = OnDeleteAction.CASCADE)
    private CustomerEntity customer;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "employee_id", nullable = false)
    @OnDelete(action = OnDeleteAction.CASCADE)
    private EmployeeEntity employee;

    @Column(name = "visit_date", nullable = false)
    private LocalDate visitDate;

    public VisitAssignmentEntity(CustomerEntity customer, LocalDate visitDate, EmployeeEntity employee) {
        this.customer = customer;
        this.visitDate = visitDate;
        this.employee = employee;
    }

    public void setEmployee(EmployeeEntity employee) {
        this.employee = employee;
    }
}
