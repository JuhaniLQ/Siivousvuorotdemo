package fi.juhani.siivousvuorot.repository;

import fi.juhani.siivousvuorot.entity.ExtraCleaningVisitEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDate;
import java.util.Optional;

public interface ExtraCleaningVisitRepository extends JpaRepository<ExtraCleaningVisitEntity, Integer> {
    Optional<ExtraCleaningVisitEntity> findByVisitIdAndCustomerCustomerId(Integer visitId, Integer customerId);

    boolean existsByCustomerCustomerIdAndVisitDate(Integer customerId, LocalDate visitDate);
}
