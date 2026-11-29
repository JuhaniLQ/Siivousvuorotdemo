package fi.juhani.siivousvuorot.repository;

import fi.juhani.siivousvuorot.entity.CleaningTypeEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface CleaningTypeRepository extends JpaRepository<CleaningTypeEntity, Long> {
    Optional<CleaningTypeEntity> findByCleaningTypeId(String cleaningTypeId);
}
