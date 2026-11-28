
package com.eduflow.backend.dto.response;

import java.util.UUID;

public record ProgrammeResponse(
        UUID id,
        String name,
        String code,
        UUID departmentId,
        String departmentName,
        boolean active
) {
    public ProgrammeResponse(
            UUID id,
            String name,
            String code,
            UUID departmentId,
            String departmentName
    ) {
        this(id, name, code, departmentId, departmentName, true);
    }
}
