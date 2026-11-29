package fi.juhani.siivousvuorot.repository;

import fi.juhani.siivousvuorot.entity.CustomerEntity;
import fi.juhani.siivousvuorot.entity.EmployeeEntity;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface CustomerRepository extends JpaRepository<CustomerEntity, Integer> {
    @Override
    @EntityGraph(attributePaths = {"regularEmployee", "extraVisits"})
    List<CustomerEntity> findAll(Sort sort);

    @Modifying
    @Query("update CustomerEntity customer set customer.regularEmployee = null where customer.regularEmployee = :employee")
    void clearRegularEmployee(@Param("employee") EmployeeEntity employee);
}
