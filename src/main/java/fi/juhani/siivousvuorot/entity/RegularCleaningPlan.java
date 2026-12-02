package fi.juhani.siivousvuorot.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.LocalDate;
import java.time.temporal.ChronoUnit;

@Embeddable
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class RegularCleaningPlan {
    @Column(nullable = false)
    private LocalDate startsOn;

    @Column(nullable = false)
    private int repeatEveryWeeks;

    @Column(nullable = false)
    private boolean paused;

    @Column(nullable = false)
    private int durationMinutes;

    public RegularCleaningPlan(LocalDate startsOn, int repeatEveryWeeks, boolean paused, int durationMinutes) {
        this.startsOn = startsOn;
        this.repeatEveryWeeks = repeatEveryWeeks;
        this.paused = paused;
        this.durationMinutes = durationMinutes;
    }

    public boolean hasVisitOn(LocalDate date) {
        long elapsed = ChronoUnit.DAYS.between(startsOn, date);
        return !paused && elapsed >= 0 && elapsed % (7L * repeatEveryWeeks) == 0;
    }
}
