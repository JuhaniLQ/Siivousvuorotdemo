package fi.juhani.siivousvuorot.repository;

import fi.juhani.siivousvuorot.entity.EmployeeEntity;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;

import java.util.Optional;

public interface EmployeeRepository extends JpaRepository<EmployeeEntity, Integer> {
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<EmployeeEntity> findByEmployeeId(Integer employeeId);
}
