package fi.juhani.siivousvuorot.repository;

import fi.juhani.siivousvuorot.entity.CustomerEntity;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CustomerRepository extends JpaRepository<CustomerEntity, Integer> {
}
