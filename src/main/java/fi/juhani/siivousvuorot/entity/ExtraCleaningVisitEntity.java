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

import java.time.LocalDate;
import java.time.LocalTime;

@Entity
@Table(name = "extra_cleaning_visits")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class ExtraCleaningVisitEntity {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Integer visitId;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "customer_id", nullable = false)
    private CustomerEntity customer;

    @Column(nullable = false)
    private LocalDate visitDate;

    @Column(nullable = false)
    private LocalTime startTime;

    @Column(nullable = false)
    private int durationMinutes;

    public ExtraCleaningVisitEntity(CustomerEntity customer, LocalDate visitDate, LocalTime startTime,
                                    int durationMinutes) {
        this.customer = customer;
        this.visitDate = visitDate;
        this.startTime = startTime;
        this.durationMinutes = durationMinutes;
    }
}
