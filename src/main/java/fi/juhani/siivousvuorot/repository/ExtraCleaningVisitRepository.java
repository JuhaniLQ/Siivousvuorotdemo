package fi.juhani.siivousvuorot.repository;

import fi.juhani.siivousvuorot.entity.ExtraCleaningVisitEntity;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ExtraCleaningVisitRepository extends JpaRepository<ExtraCleaningVisitEntity, Integer> {
}
