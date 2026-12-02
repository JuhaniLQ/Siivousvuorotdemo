package fi.juhani.siivousvuorot.entity;

import jakarta.persistence.CascadeType;
import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.MapKeyColumn;
import jakarta.persistence.OneToMany;
import jakarta.persistence.OrderBy;
import jakarta.persistence.Table;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.BatchSize;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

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

    @ElementCollection
    @CollectionTable(name = "customer_cleaning_plans", joinColumns = @JoinColumn(name = "customer_id"))
    @MapKeyColumn(name = "effective_from")
    @BatchSize(size = 32)
    private Map<LocalDate, RegularCleaningPlan> cleaningPlans = new HashMap<>();

    @OneToMany(mappedBy = "customer", cascade = CascadeType.REMOVE)
    @OrderBy("visitDate ASC, visitId ASC")
    private List<ExtraCleaningVisitEntity> extraVisits = new ArrayList<>();

    public void setRegularEmployee(EmployeeEntity employee) {
        this.regularEmployee = employee;
    }

    public void setInitialCleaningPlan(RegularCleaningPlan plan) {
        this.regularCleaningStartsOn = plan.getStartsOn();
        this.repeatEveryWeeks = plan.getRepeatEveryWeeks();
        this.regularCleaningPaused = plan.isPaused();
        this.regularCleaningDurationMinutes = plan.getDurationMinutes();
    }

    public RegularCleaningPlan initialCleaningPlan() {
        if (regularCleaningStartsOn == null || repeatEveryWeeks == null || repeatEveryWeeks <= 0) return null;
        return new RegularCleaningPlan(regularCleaningStartsOn, repeatEveryWeeks, Boolean.TRUE.equals(regularCleaningPaused),
                regularCleaningDurationMinutes == null ? 120 : regularCleaningDurationMinutes);
    }

    public RegularCleaningPlan cleaningPlanOn(LocalDate date) {
        return cleaningPlans.entrySet().stream()
                .filter(plan -> !plan.getKey().isAfter(date))
                .max(Map.Entry.comparingByKey())
                .map(Map.Entry::getValue)
                .orElseGet(this::initialCleaningPlan);
    }

    public boolean hasRegularVisitOn(LocalDate date) {
        RegularCleaningPlan plan = cleaningPlanOn(date);
        return plan != null && plan.hasVisitOn(date);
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
