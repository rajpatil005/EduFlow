package com.eduflow.backend.controller;

import com.eduflow.backend.dto.request.CreateTeacherRequest;
import com.eduflow.backend.dto.response.TeacherResponse;
import com.eduflow.backend.entity.Role;
import com.eduflow.backend.entity.User;
import com.eduflow.backend.repository.TeacherRepository;
import com.eduflow.backend.repository.UserRepository;
import com.eduflow.backend.service.TeacherService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.util.UUID;

@RestController
@RequestMapping("/api/hod/teachers")
@RequiredArgsConstructor
public class HodTeacherController {

    private final UserRepository userRepository;
    private final TeacherRepository teacherRepository;
    private final TeacherService teacherService;

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public TeacherResponse create(@Valid @RequestBody CreateTeacherRequest request,
                                  Authentication authentication) {
        User hod = userRepository.findByEmail(authentication.getName())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "User not found"));
        if (hod.getRole() != Role.HOD) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only a HOD can add teachers here");
        }
        UUID departmentId = teacherRepository.findByUserId(hod.getId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN, "HOD profile not found"))
                .getDepartmentId();

        return teacherService.createTeacher(new CreateTeacherRequest(
                request.name(), request.email(), request.password(), request.employeeId(), departmentId));
    }
}