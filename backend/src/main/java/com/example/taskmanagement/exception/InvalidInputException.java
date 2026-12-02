package com.example.taskmanagement.exception;

/** 入力の内容が、正しくないときの例外(400 になる)。どの項目か(field)と、理由(message)を持つ。 */
public class InvalidInputException extends RuntimeException {

    private static final long serialVersionUID = 1L;

    private final String field;

    public InvalidInputException(String field, String message) {
        super(message);
        this.field = field;
    }

    public String getField() {
        return field;
    }
}
