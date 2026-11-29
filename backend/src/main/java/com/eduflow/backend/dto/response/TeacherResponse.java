package com.eduflow.backend.dto.response;

import java.util.UUID;

public record TeacherResponse(
        UUID id,
        UUID userId,
        String name,
        String email,
        String employeeId,
        UUID departmentId,
        boolean active
) {
    public TeacherResponse(
            UUID id,
            UUID userId,
            String name,
            String email,
            String employeeId,
            UUID departmentId
    ) {
        this(id, userId, name, email, employeeId, departmentId, true);
    }
}