package com.eduflow.backend.controller;

import com.eduflow.backend.dto.request.CreateAssessmentComponentRequest;
import com.eduflow.backend.dto.response.AssessmentComponentResponse;
import com.eduflow.backend.dto.response.StudentResponse;
import com.eduflow.backend.entity.TeacherAssignment;
import com.eduflow.backend.repository.TeacherAssignmentRepository;
import com.eduflow.backend.repository.TeacherRepository;
import com.eduflow.backend.repository.UserRepository;
import com.eduflow.backend.service.AssessmentComponentService;
import com.eduflow.backend.service.StudentService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/teacher")
@RequiredArgsConstructor
public class TeacherPortalController {

    private final TeacherAssignmentRepository assignmentRepository;
    private final TeacherRepository teacherRepository;
    private final UserRepository userRepository;
    private final AssessmentComponentService componentService;
    private final StudentService studentService;
    private final JdbcTemplate jdbcTemplate;

    public record SubjectRow(UUID assignmentId, UUID id, String name, String code, Integer credits,
                             String semesterName, UUID divisionId, String divisionName) {}

    public record UnitRow(int unitNumber, String title) {}

    public record AssignmentRow(UUID id, UUID subjectId, String subjectName, String divisionName) {}

    @GetMapping("/subjects")
    @Transactional(readOnly = true)
    public List<SubjectRow> subjects(Authentication authentication) {
        return myAssignments(authentication).stream()
                .map(a -> new SubjectRow(
                        a.getId(),
                        a.getSubject().getId(),
                        a.getSubject().getName(),
                        a.getSubject().getCode(),
                        a.getSubject().getCredits(),
                        a.getSubject().getSemester().getName(),
                        a.getDivision().getId(),
                        a.getDivision().getName()))
                .toList();
    }

    @GetMapping("/subjects/{subjectId}/syllabus")
    @Transactional(readOnly = true)
    public List<UnitRow> syllabus(@PathVariable UUID subjectId, Authentication authentication) {
        requireSubject(subjectId, authentication);
        return jdbcTemplate.query(
                "SELECT u.unit_number, u.title FROM syllabus_units u "
                        + "WHERE u.syllabus_id = (SELECT s.id FROM syllabus s WHERE s.subject_id = ? "
                        + "ORDER BY s.version DESC LIMIT 1) ORDER BY u.unit_number",
                (rs, i) -> new UnitRow(rs.getInt("unit_number"), rs.getString("title")),
                subjectId);
    }

    @GetMapping("/assignments")
    @Transactional(readOnly = true)
    public List<AssignmentRow> assignments(Authentication authentication) {
        return myAssignments(authentication).stream()
                .map(a -> new AssignmentRow(
                        a.getId(),
                        a.getSubject().getId(),
                        a.getSubject().getName(),
                        a.getDivision().getName()))
                .toList();
    }

    @GetMapping("/assessment-components")
    @Transactional(readOnly = true)
    public List<AssessmentComponentResponse> components(@RequestParam UUID subjectId,
                                                        Authentication authentication) {
        requireSubject(subjectId, authentication);
        return componentService.getAll(subjectId);
    }

    @PostMapping("/assessment-components")
    @Transactional
    public AssessmentComponentResponse createComponent(
            @Valid @RequestBody CreateAssessmentComponentRequest request,
            Authentication authentication) {
        requireSubject(request.subjectId(), authentication);
        return componentService.create(request);
    }

    @GetMapping("/students")
    @Transactional(readOnly = true)
    public List<StudentResponse> students(@RequestParam UUID divisionId, Authentication authentication) {
        boolean assigned = myAssignments(authentication).stream()
                .anyMatch(a -> a.getDivision().getId().equals(divisionId));
        if (!assigned) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You are not assigned to this division");
        }
        return studentService.getStudentsByDivision(divisionId);
    }

    private void requireSubject(UUID subjectId, Authentication authentication) {
        boolean assigned = myAssignments(authentication).stream()
                .anyMatch(a -> a.getSubject().getId().equals(subjectId));
        if (!assigned) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You are not assigned to this subject");
        }
    }

    private List<TeacherAssignment> myAssignments(Authentication authentication) {
        UUID userId = userRepository.findByEmail(authentication.getName())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "User not found"))
                .getId();
        UUID teacherId = teacherRepository.findByUserId(userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN, "Not a teacher"))
                .getId();
        return assignmentRepository.findAllByTeacher_Id(teacherId);
    }
}