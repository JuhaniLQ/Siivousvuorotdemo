package fi.juhani.siivousvuorot.io;

import lombok.Builder;
import lombok.Data;

import java.sql.Timestamp;

@Data
@Builder
public class CleaningTypeResponse {
    private String categoryId;
    private String name;
    private String description;
    private String bgColor;


    private Timestamp createdAt;
    private Timestamp updatedAt;
    private String imgUrl;
}
