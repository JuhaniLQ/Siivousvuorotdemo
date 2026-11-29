package fi.juhani.siivousvuorot.io;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Builder
@Data
@NoArgsConstructor
@AllArgsConstructor
public class CleaningTypeRequest {
    private String name;
    private String description;
    private String bgColor;

}
