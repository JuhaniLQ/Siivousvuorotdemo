package fi.juhani.siivousvuorot.controller;

import fi.juhani.siivousvuorot.io.CleaningTypeRequest;
import fi.juhani.siivousvuorot.io.CleaningTypeResponse;
import fi.juhani.siivousvuorot.service.CleaningTypeService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.ObjectMapper;

import java.util.List;

@RestController
@RequestMapping("/categories")
@RequiredArgsConstructor
public class CleaningTypeController {

    private final CleaningTypeService cleaningTypeService ;

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public CleaningTypeResponse createCleaningType(@RequestPart("category") String cleaningTypeJson, @RequestPart("file")MultipartFile file) {
        ObjectMapper objectMapper = new ObjectMapper();
        CleaningTypeRequest request = null;
        try {
            request = objectMapper.readValue(cleaningTypeJson, CleaningTypeRequest.class);
            return cleaningTypeService.createCleaningType(request, file);
        } catch (JacksonException e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Exception occurred while passing the json"+e.getMessage());
        }
    }

    @GetMapping
    public List<CleaningTypeResponse> listCleaningTypes() {
        return cleaningTypeService.listCleaningTypes();
    }

    @ResponseStatus(HttpStatus.NO_CONTENT)
    @DeleteMapping("/{categoryId}")
    public void deleteCleaningType(@PathVariable("categoryId") String cleaningTypeId) {
        try {
            cleaningTypeService.deleteCleaningType(cleaningTypeId);
        } catch (Exception e) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Cleaning type not found: "+ e.getMessage());
        }

    }
}
