package com.eduflow.backend.service;

import com.eduflow.backend.dto.request.UpdateUserRequest;
import com.eduflow.backend.dto.response.UserResponse;
import com.eduflow.backend.entity.User;
import com.eduflow.backend.mapper.UserMapper;
import com.eduflow.backend.repository.*;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.Locale;
import java.util.UUID;

@Service
@Transactional(readOnly = true)
public class UserService {

    private final UserRepository userRepository;
    private final TeacherRepository teacherRepository;
    private final StudentRepository studentRepository;
    private final TeacherAssignmentRepository teacherAssignmentRepository;
    private final DepartmentHodAssignmentRepository hodAssignmentRepository;
    private final AttendanceRecordRepository attendanceRecordRepository;
    private final AssessmentMarkRepository assessmentMarkRepository;
    private final UserMapper userMapper;

    public UserService(
            UserRepository userRepository,
            TeacherRepository teacherRepository,
            StudentRepository studentRepository,
            TeacherAssignmentRepository teacherAssignmentRepository,
            DepartmentHodAssignmentRepository hodAssignmentRepository,
            AttendanceRecordRepository attendanceRecordRepository,
            AssessmentMarkRepository assessmentMarkRepository,
            UserMapper userMapper
    ) {
        this.userRepository = userRepository;
        this.teacherRepository = teacherRepository;
        this.studentRepository = studentRepository;
        this.teacherAssignmentRepository = teacherAssignmentRepository;
        this.hodAssignmentRepository = hodAssignmentRepository;
        this.attendanceRecordRepository = attendanceRecordRepository;
        this.assessmentMarkRepository = assessmentMarkRepository;
        this.userMapper = userMapper;
    }

    public Page<UserResponse> getAllUsers(Pageable pageable) {
        return userRepository.findAll(pageable)
                .map(userMapper::toResponse);
    }

    public UserResponse getUserById(UUID id) {
        User user = findUserById(id);
        return userMapper.toResponse(user);
    }

    @Transactional
    public UserResponse updateUserById(
            UUID id,
            UpdateUserRequest request
    ) {
        User user = findUserById(id);

        String normalizedEmail = request.email()
                .trim()
                .toLowerCase(Locale.ROOT);

        boolean emailChanged =
                !user.getEmail().equalsIgnoreCase(normalizedEmail);

        if (emailChanged
                && userRepository.existsByEmail(normalizedEmail)) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Email is already registered"
            );
        }

        user.updateProfile(
                request.name().trim(),
                normalizedEmail
        );

        User savedUser = userRepository.save(user);

        return userMapper.toResponse(savedUser);
    }

    @Transactional
    public UserResponse deactivateUser(UUID id, String currentAdminEmail) {
        User user = findUserById(id);
        if (currentAdminEmail != null && user.getEmail().equalsIgnoreCase(currentAdminEmail)) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "You cannot deactivate your own account"
            );
        }
        if (!user.isActive()) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "User is already deactivated"
            );
        }
        user.deactivate();
        return userMapper.toResponse(userRepository.save(user));
    }

    @Transactional
    public UserResponse activateUser(UUID id) {
        User user = findUserById(id);
        if (user.isActive()) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "User is already active"
            );
        }
        user.activate();
        return userMapper.toResponse(userRepository.save(user));
    }

    @Transactional
    public void deleteUserById(UUID id, String currentAdminEmail) {
        User user = findUserById(id);

        if (currentAdminEmail != null && user.getEmail().equalsIgnoreCase(currentAdminEmail)) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "You cannot delete your own account"
            );
        }

        if (hodAssignmentRepository.existsByAssignedBy(id)) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Cannot delete: user has HOD assignment history. Deactivate instead."
            );
        }

        teacherRepository.findByUserId(id).ifPresent(teacher -> {
            if (!teacherAssignmentRepository.findAllByTeacher_Id(teacher.getId()).isEmpty()
                    || hodAssignmentRepository.existsByTeacherId(teacher.getId())) {
                throw new ResponseStatusException(
                        HttpStatus.CONFLICT,
                        "Cannot delete: teacher has assignments or HOD history. Deactivate instead."
                );
            }
            teacherRepository.delete(teacher);
        });

        studentRepository.findByUser_Id(id).ifPresent(student -> {
            if (attendanceRecordRepository.existsByStudentId(student.getId())
                    || assessmentMarkRepository.existsByStudent_Id(student.getId())) {
                throw new ResponseStatusException(
                        HttpStatus.CONFLICT,
                        "Cannot delete: student has attendance or marks records. Deactivate instead."
                );
            }
            studentRepository.delete(student);
        });

        userRepository.delete(user);
    }

    private User findUserById(UUID id) {
        return userRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "User not found"
                ));
    }
}
