package com.ben10draft.storage;

import org.springframework.web.multipart.MultipartFile;

public interface AssetStorageService {
    record StoredAsset(String publicPath, String originalFilename, long sizeBytes, String mimeType) {}

    StoredAsset storeImage(String folder, MultipartFile file);
    void deleteIfManaged(String publicPath);
}
