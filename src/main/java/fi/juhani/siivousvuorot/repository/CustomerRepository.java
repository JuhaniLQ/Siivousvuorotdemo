package fi.juhani.siivousvuorot.repository;

import fi.juhani.siivousvuorot.entity.CustomerEntity;
import fi.juhani.siivousvuorot.entity.EmployeeEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface CustomerRepository extends JpaRepository<CustomerEntity, Integer> {
    @Modifying
    @Query("update CustomerEntity customer set customer.regularEmployee = null where customer.regularEmployee = :employee")
    void clearRegularEmployee(@Param("employee") EmployeeEntity employee);
}
