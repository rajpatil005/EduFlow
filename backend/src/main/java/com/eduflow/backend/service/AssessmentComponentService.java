
package com.eduflow.backend.service;

import com.eduflow.backend.dto.request.CreateAssessmentComponentRequest;
import com.eduflow.backend.dto.request.UpdateAssessmentComponentRequest;
import com.eduflow.backend.dto.response.AssessmentComponentResponse;
import com.eduflow.backend.entity.AssessmentComponent;
import com.eduflow.backend.mapper.AssessmentComponentMapper;
import com.eduflow.backend.repository.AssessmentComponentRepository;
import com.eduflow.backend.repository.AssessmentRepository;
import com.eduflow.backend.repository.SubjectRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class AssessmentComponentService {

    private final AssessmentComponentRepository componentRepository;
    private final AssessmentRepository assessmentRepository;
    private final SubjectRepository subjectRepository;
    private final AssessmentComponentMapper mapper;

    @Transactional
    public AssessmentComponentResponse create(
            CreateAssessmentComponentRequest request
    ) {
        var subject = subjectRepository.findById(request.subjectId())
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Subject not found"
                ));

        if (componentRepository.existsBySubject_IdAndCodeIgnoreCase(
                request.subjectId(), request.code()
        )) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT, "Component code already exists for this subject"
            );
        }

        AssessmentComponent component = new AssessmentComponent(
                subject,
                request.code().trim(),
                request.name().trim(),
                request.maxMarks(),
                request.weightage(),
                request.displayOrder()
        );

        return mapper.toResponse(componentRepository.save(component));
    }

    @Transactional(readOnly = true)
    public List<AssessmentComponentResponse> getAll(
            UUID subjectId,
            boolean activeOnly
    ) {
        List<AssessmentComponent> components;
        if (subjectId == null) {
            components = activeOnly
                    ? componentRepository.findAllByActiveTrue()
                    : componentRepository.findAll();
        } else {
            components = activeOnly
                    ? componentRepository.findAllBySubject_IdAndActiveTrueOrderByDisplayOrderAsc(subjectId)
                    : componentRepository.findAllBySubject_IdOrderByDisplayOrderAsc(subjectId);
        }

        return components.stream().map(mapper::toResponse).toList();
    }

    @Transactional
    public AssessmentComponentResponse update(
            UUID id,
            UpdateAssessmentComponentRequest request
    ) {
        AssessmentComponent component = getComponentById(id);

        var subject = subjectRepository.findById(request.subjectId())
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Subject not found"
                ));

        if (componentRepository.existsBySubject_IdAndCodeIgnoreCaseAndIdNot(
                request.subjectId(), request.code(), id
        )) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT, "Component code already exists for this subject"
            );
        }

        component.updateDetails(
                subject,
                request.code().trim(),
                request.name().trim(),
                request.maxMarks(),
                request.weightage(),
                request.displayOrder()
        );

        return mapper.toResponse(component);
    }

    @Transactional
    public AssessmentComponentResponse deactivate(UUID id) {
        AssessmentComponent component = getComponentById(id);
        component.deactivate();
        return mapper.toResponse(component);
    }

    @Transactional
    public AssessmentComponentResponse activate(UUID id) {
        AssessmentComponent component = getComponentById(id);
        component.activate();
        return mapper.toResponse(component);
    }

    @Transactional
    public void delete(UUID id) {
        AssessmentComponent component = getComponentById(id);

        if (assessmentRepository.existsByAssessmentComponent_Id(id)) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Cannot delete: assessments exist for this component. Use deactivate instead."
            );
        }

        componentRepository.delete(component);
    }

    private AssessmentComponent getComponentById(UUID id) {
        return componentRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Assessment component not found"
                ));
    }
}
