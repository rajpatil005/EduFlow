
package com.eduflow.backend.dto.response;

import java.util.UUID;

public record SubjectResponse(
        UUID id,
        String name,
        String code,
        Integer credits,
        UUID semesterId,
        String semesterName,
        Integer semesterNumber,
        String programmeName,
        boolean active
) {
    public SubjectResponse(
            UUID id,
            String name,
            String code,
            Integer credits,
            UUID semesterId,
            String semesterName,
            Integer semesterNumber,
            String programmeName
    ) {
        this(id, name, code, credits, semesterId, semesterName, semesterNumber, programmeName, true);
    }
}
