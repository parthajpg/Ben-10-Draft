package com.ben10draft.storage;

import com.ben10draft.common.ApiException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.nio.file.*;
import java.util.Set;
import java.util.UUID;

@Service
public class LocalPersistentAssetStorage implements AssetStorageService {

    private static final long MAX_BYTES = 5 * 1024 * 1024;
    private static final Set<String> ALLOWED_FOLDERS = Set.of("aliens", "universes", "cards", "ui");
    private final Path rootDir;

    public LocalPersistentAssetStorage(@Value("${app.storage.upload-dir:./uploads}") String uploadDir) throws IOException {
        this.rootDir = Paths.get(uploadDir).toAbsolutePath().normalize();
        Files.createDirectories(this.rootDir);
    }

    @Override
    public StoredAsset storeImage(String folder, MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "EMPTY_FILE", "Uploaded file is empty.");
        }
        if (file.getSize() > MAX_BYTES) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "FILE_TOO_LARGE", "Image exceeds 5MB limit.");
        }
        String safeFolder = (folder != null && ALLOWED_FOLDERS.contains(folder.toLowerCase()))
            ? folder.toLowerCase() : "aliens";

        byte[] bytes;
        try {
            bytes = file.getBytes();
        } catch (IOException e) {
            throw new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, "READ_FAILED", "Failed to read upload.");
        }

        String detectedExt = detectImageExtension(bytes);
        if (detectedExt == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_IMAGE_TYPE", "Only PNG, JPEG, and WebP images are supported.");
        }

        String filename = UUID.randomUUID() + "." + detectedExt;
        Path targetDir = rootDir.resolve(safeFolder).normalize();
        Path targetFile = targetDir.resolve(filename).normalize();
        if (!targetFile.startsWith(rootDir)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_PATH", "Invalid storage path.");
        }

        try {
            Files.createDirectories(targetDir);
            Files.write(targetFile, bytes, StandardOpenOption.CREATE_NEW);
        } catch (IOException e) {
            throw new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, "STORE_FAILED", "Failed to save uploaded image.");
        }

        String mime = switch (detectedExt) {
            case "png" -> "image/png";
            case "jpg" -> "image/jpeg";
            case "webp" -> "image/webp";
            default -> "application/octet-stream";
        };
        return new StoredAsset("uploads/" + safeFolder + "/" + filename, file.getOriginalFilename(), bytes.length, mime);
    }

    @Override
    public void deleteIfManaged(String publicPath) {
        if (publicPath == null || !publicPath.startsWith("uploads/")) return;
        Path rel = Paths.get(publicPath.substring("uploads/".length()));
        Path target = rootDir.resolve(rel).normalize();
        if (target.startsWith(rootDir)) {
            try { Files.deleteIfExists(target); } catch (IOException ignored) {}
        }
    }

    private String detectImageExtension(byte[] b) {
        if (b.length >= 8 && b[0] == (byte) 0x89 && b[1] == 0x50 && b[2] == 0x4E && b[3] == 0x47) {
            return "png";
        }
        if (b.length >= 3 && b[0] == (byte) 0xFF && b[1] == (byte) 0xD8 && b[2] == (byte) 0xFF) {
            return "jpg";
        }
        if (b.length >= 12 && b[0] == 'R' && b[1] == 'I' && b[2] == 'F' && b[3] == 'F'
            && b[8] == 'W' && b[9] == 'E' && b[10] == 'B' && b[11] == 'P') {
            return "webp";
        }
        return null;
    }
}
