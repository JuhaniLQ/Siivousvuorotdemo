package fi.juhani.siivousvuorot.repository;

import fi.juhani.siivousvuorot.entity.EmployeeEntity;
import fi.juhani.siivousvuorot.entity.VisitAssignmentEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface VisitAssignmentRepository extends JpaRepository<VisitAssignmentEntity, Integer> {
    Optional<VisitAssignmentEntity> findByCustomerCustomerIdAndVisitDate(Integer customerId, LocalDate visitDate);

    List<VisitAssignmentEntity> findAllByEmployeeEmployeeIdAndVisitDate(Integer employeeId, LocalDate visitDate);

    List<VisitAssignmentEntity> findAllByCustomerCustomerIdAndVisitDateGreaterThanEqual(Integer customerId, LocalDate visitDate);

    @Query("""
            select assignment from VisitAssignmentEntity assignment
            where assignment.visitDate < :today or not exists (
                select absence.absenceId from EmployeeAbsenceEntity absence
                where absence.employee = assignment.employee
                  and assignment.visitDate between absence.startDate and absence.endDate
            )
            """)
    List<VisitAssignmentEntity> findVisibleAssignments(@Param("today") LocalDate today);

    @Modifying
    @Query("""
            delete from VisitAssignmentEntity assignment
            where assignment.employee = :employee and assignment.visitDate between :startDate and :endDate
            """)
    void clearEmployeeAssignments(@Param("employee") EmployeeEntity employee,
                                  @Param("startDate") LocalDate startDate, @Param("endDate") LocalDate endDate);

    @Modifying
    @Query("delete from VisitAssignmentEntity assignment where assignment.visitDate = :date")
    void clearDate(@Param("date") LocalDate date);
}
