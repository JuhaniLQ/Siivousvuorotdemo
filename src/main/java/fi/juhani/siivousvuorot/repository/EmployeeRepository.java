package fi.juhani.siivousvuorot.repository;

import fi.juhani.siivousvuorot.entity.EmployeeEntity;
import org.springframework.data.jpa.repository.JpaRepository;

public interface EmployeeRepository extends JpaRepository<EmployeeEntity, Integer> {
}
