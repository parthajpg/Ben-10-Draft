package com.ben10draft.common;

public enum Category {
    IQ("IQ"),
    STRENGTH("Strength"),
    SPEED("Speed"),
    DURABILITY("Durability"),
    BATTLE_IQ("Battle IQ"),
    SPECIAL_ABILITY("Special Ability");

    private final String label;

    Category(String label) {
        this.label = label;
    }

    public String getLabel() {
        return label;
    }
}
