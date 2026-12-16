package com.ben10draft.alien;

import jakarta.persistence.*;
import java.util.UUID;

@Entity
@Table(name = "alien_assets")
public class AlienAssetEntity {
    @Id
    private UUID id;

    @OneToOne
    @JoinColumn(name = "alien_id", nullable = false)
    private AlienEntity alien;

    @Column(name = "portrait_path", nullable = false)
    private String portraitPath;

    @Column(name = "battle_art_path", nullable = false)
    private String battleArtPath;

    @Column(name = "download_status", nullable = false)
    private String downloadStatus;

    @Column(name = "license_info")
    private String licenseInfo;

    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }
    public void setAlien(AlienEntity alien) { this.alien = alien; }
    public String getPortraitPath() { return portraitPath; }
    public void setPortraitPath(String portraitPath) { this.portraitPath = portraitPath; }
    public String getBattleArtPath() { return battleArtPath; }
    public void setBattleArtPath(String battleArtPath) { this.battleArtPath = battleArtPath; }
    public String getDownloadStatus() { return downloadStatus; }
    public void setDownloadStatus(String downloadStatus) { this.downloadStatus = downloadStatus; }
    public String getLicenseInfo() { return licenseInfo; }
    public void setLicenseInfo(String licenseInfo) { this.licenseInfo = licenseInfo; }
}
