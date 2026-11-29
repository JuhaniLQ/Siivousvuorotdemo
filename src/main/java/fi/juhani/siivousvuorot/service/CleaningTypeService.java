package fi.juhani.siivousvuorot.service;

import fi.juhani.siivousvuorot.io.CleaningTypeRequest;
import fi.juhani.siivousvuorot.io.CleaningTypeResponse;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

public interface CleaningTypeService {
    CleaningTypeResponse createCleaningType(CleaningTypeRequest request, MultipartFile file);

    List<CleaningTypeResponse> listCleaningTypes();

    void deleteCleaningType(String cleaningTypeId);
}
