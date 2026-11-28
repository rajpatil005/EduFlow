
package com.eduflow.backend.dto.response;

import java.util.UUID;

public record AssessmentComponentResponse(
        UUID id,
        UUID subjectId,
        String code,
        String name,
        Integer maxMarks,
        Integer weightage,
        Integer displayOrder,
        boolean active
) {
    public AssessmentComponentResponse(
            UUID id,
            UUID subjectId,
            String code,
            String name,
            Integer maxMarks,
            Integer weightage,
            Integer displayOrder
    ) {
        this(id, subjectId, code, name, maxMarks, weightage, displayOrder, true);
    }
}
