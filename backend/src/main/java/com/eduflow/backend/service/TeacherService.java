package com.eduflow.backend.service;

import com.eduflow.backend.dto.request.CreateTeacherRequest;
import com.eduflow.backend.dto.response.TeacherResponse;
import com.eduflow.backend.entity.Teacher;
import com.eduflow.backend.entity.User;
import com.eduflow.backend.entity.Role;
import com.eduflow.backend.repository.DepartmentRepository;
import com.eduflow.backend.repository.TeacherRepository;
import com.eduflow.backend.repository.UserRepository;
import java.util.UUID;

import lombok.RequiredArgsConstructor;

import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class TeacherService {

    private final UserRepository userRepository;
    private final TeacherRepository teacherRepository;
    private final DepartmentRepository departmentRepository;
    private final PasswordEncoder passwordEncoder;

    @Transactional
    public TeacherResponse createTeacher(CreateTeacherRequest request) {

        String email = request.email().trim().toLowerCase(Locale.ROOT);
        String employeeId = request.employeeId().trim();

        if (userRepository.existsByEmail(email)) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Email is already registered"
            );
        }

        if (teacherRepository.existsByEmployeeId(employeeId)) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Employee ID already exists"
            );
        }

        if (!departmentRepository.existsById(request.departmentId())) {
            throw new ResponseStatusException(
                    HttpStatus.NOT_FOUND,
                    "Department not found"
            );
        }

        User user = new User(
                request.name().trim(),
                Role.TEACHER,
                email,
                passwordEncoder.encode(request.password())
        );

        User savedUser = userRepository.save(user);

        Teacher teacher = new Teacher();
        teacher.setUserId(savedUser.getId());
        teacher.setEmployeeId(employeeId);
        teacher.setDepartmentId(request.departmentId());

        Teacher savedTeacher = teacherRepository.save(teacher);

        return new TeacherResponse(
                savedTeacher.getId(),
                savedUser.getId(),
                savedUser.getName(),
                savedUser.getEmail(),
                savedTeacher.getEmployeeId(),
                savedTeacher.getDepartmentId(),
                savedUser.isActive()
        );
    }

    @Transactional(readOnly = true)
    public List<TeacherResponse> getAllTeachers(UUID departmentId, boolean activeOnly) {
        List<Teacher> teachers = departmentId == null
                ? teacherRepository.findAll()
                : teacherRepository.findAllByDepartmentId(departmentId);

        List<UUID> userIds = teachers.stream()
                .map(Teacher::getUserId)
                .toList();

        Map<UUID, User> usersById = userRepository.findAllById(userIds).stream()
                .collect(Collectors.toMap(User::getId, Function.identity()));

        return teachers.stream()
                .map(teacher -> {
                    User user = usersById.get(teacher.getUserId());
                    if (user == null) {
                        throw new ResponseStatusException(
                                HttpStatus.NOT_FOUND,
                                "Teacher user account not found"
                        );
                    }
                    return new TeacherResponse(
                            teacher.getId(),
                            user.getId(),
                            user.getName(),
                            user.getEmail(),
                            teacher.getEmployeeId(),
                            teacher.getDepartmentId(),
                            user.isActive()
                    );
                })
                .filter(response -> !activeOnly || response.active())
                .toList();
    }

    @Transactional
    public void deactivateTeacher(UUID teacherId) {

        Teacher teacher = teacherRepository.findById(teacherId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Teacher not found"
                ));

        User user = userRepository.findById(teacher.getUserId())
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Teacher user account not found"
                ));

        if (!user.isActive()) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Teacher is already deactivated"
            );
        }

        user.deactivate();

        userRepository.save(user);
    }

    @Transactional
    public void activateTeacher(UUID teacherId) {

        Teacher teacher = teacherRepository.findById(teacherId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Teacher not found"
                ));

        User user = userRepository.findById(teacher.getUserId())
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Teacher user account not found"
                ));

        if (user.isActive()) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Teacher is already active"
            );
        }

        user.activate();

        userRepository.save(user);
    }
}