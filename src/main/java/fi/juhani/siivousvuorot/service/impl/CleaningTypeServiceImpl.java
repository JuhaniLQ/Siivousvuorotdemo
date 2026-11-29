package fi.juhani.siivousvuorot.service.impl;

import fi.juhani.siivousvuorot.entity.CleaningTypeEntity;
import fi.juhani.siivousvuorot.io.CleaningTypeRequest;
import fi.juhani.siivousvuorot.io.CleaningTypeResponse;
import fi.juhani.siivousvuorot.repository.CleaningTypeRepository;
import fi.juhani.siivousvuorot.service.CleaningTypeService;
import fi.juhani.siivousvuorot.service.FileUploadService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class CleaningTypeServiceImpl implements CleaningTypeService {

    private final CleaningTypeRepository cleaningTypeRepository;
    private final FileUploadService fileUploadService;

    @Override
    public CleaningTypeResponse createCleaningType(CleaningTypeRequest request, MultipartFile file) {
        String imgUrl = fileUploadService.uploadFile(file);
        CleaningTypeEntity newCleaningType = convertToEntity(request);
        newCleaningType.setImgUrl(imgUrl);
        newCleaningType = cleaningTypeRepository.save(newCleaningType);
        return convertToResponse(newCleaningType);
    }

    @Override
    public List<CleaningTypeResponse> listCleaningTypes() {
        return cleaningTypeRepository.findAll()
                .stream()
                .map(cleaningTypeEntity -> convertToResponse(cleaningTypeEntity))
                .collect(Collectors.toList());
    }

    @Override
    public void deleteCleaningType(String cleaningTypeId) {
        CleaningTypeEntity existingCleaningType = cleaningTypeRepository.findByCleaningTypeId(cleaningTypeId)
                .orElseThrow(() -> new RuntimeException("Cleaning type not found:" + cleaningTypeId));
        fileUploadService.deleteFile(existingCleaningType.getImgUrl());
        cleaningTypeRepository.delete(existingCleaningType);
    }

    private CleaningTypeResponse convertToResponse(CleaningTypeEntity newCleaningType) {
        return CleaningTypeResponse.builder()
                .categoryId(newCleaningType.getCleaningTypeId())
                .name(newCleaningType.getName())
                .description(newCleaningType.getDescription())
                .bgColor(newCleaningType.getBgColor())
                .imgUrl(newCleaningType.getImgUrl())
                .createdAt(newCleaningType.getCreatedAt())
                .updatedAt(newCleaningType.getUpdatedAt())
                .build();
    }

    private CleaningTypeEntity convertToEntity(CleaningTypeRequest request) {
        return CleaningTypeEntity.builder()
                .cleaningTypeId(UUID.randomUUID().toString())
                .name(request.getName())
                .description(request.getDescription())
                .bgColor(request.getBgColor())
                .build();
    }
}
