package fi.juhani.siivousvuorot.repository;

import fi.juhani.siivousvuorot.entity.EmployeeAbsenceEntity;
import fi.juhani.siivousvuorot.entity.EmployeeEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.util.List;

public interface EmployeeAbsenceRepository extends JpaRepository<EmployeeAbsenceEntity, Integer> {
    List<EmployeeAbsenceEntity> findAllByEndDateGreaterThanEqualOrderByStartDateAscAbsenceIdAsc(LocalDate date);

    List<EmployeeAbsenceEntity> findAllByEmployeeEmployeeIdAndEndDateGreaterThanEqualOrderByStartDateAscAbsenceIdAsc(
            Integer employeeId, LocalDate date);

    @Query("""
            select absence from EmployeeAbsenceEntity absence
            where absence.employee = :employee and absence.startDate <= :endDate and absence.endDate >= :startDate
            order by absence.startDate, absence.absenceId
            """)
    List<EmployeeAbsenceEntity> findOverlapping(@Param("employee") EmployeeEntity employee,
                                               @Param("startDate") LocalDate startDate, @Param("endDate") LocalDate endDate);

    @Query("""
            select count(absence) from EmployeeAbsenceEntity absence
            where absence.employee.employeeId = :employeeId
              and :date between absence.startDate and absence.endDate
            """)
    long countOnDate(@Param("employeeId") Integer employeeId, @Param("date") LocalDate date);

    @Modifying
    @Query("delete from EmployeeAbsenceEntity absence where absence.employee = :employee")
    void deleteForEmployee(@Param("employee") EmployeeEntity employee);
}
