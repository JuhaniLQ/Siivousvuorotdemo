package fi.juhani.siivousvuorot.entity;

import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToMany;
import jakarta.persistence.OrderBy;
import jakarta.persistence.Table;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;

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

    private LocalDate regularCleaningStartsOn;
    private Integer repeatEveryWeeks;
    private Boolean regularCleaningPaused;
    private Integer regularCleaningDurationMinutes;

    @OneToMany(mappedBy = "customer", cascade = CascadeType.REMOVE)
    @OrderBy("visitDate ASC, visitId ASC")
    private List<ExtraCleaningVisitEntity> extraVisits = new ArrayList<>();

    public void setRegularEmployee(EmployeeEntity employee) {
        this.regularEmployee = employee;
    }

    public void setRegularCleaning(LocalDate startsOn, Integer repeatEveryWeeks, boolean paused, Integer durationMinutes) {
        this.regularCleaningStartsOn = startsOn;
        this.repeatEveryWeeks = repeatEveryWeeks;
        this.regularCleaningPaused = paused;
        this.regularCleaningDurationMinutes = durationMinutes;
    }

    public int regularCleaningDurationMinutes() {
        return regularCleaningDurationMinutes == null ? 120 : regularCleaningDurationMinutes;
    }

    public boolean hasRegularVisitOn(LocalDate date) {
        if (regularCleaningStartsOn == null || repeatEveryWeeks == null || repeatEveryWeeks <= 0
                || Boolean.TRUE.equals(regularCleaningPaused)) return false;
        long elapsed = ChronoUnit.DAYS.between(regularCleaningStartsOn, date);
        return elapsed >= 0 && elapsed % (7L * repeatEveryWeeks) == 0;
    }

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
