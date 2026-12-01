package com.example.taskmanagement.exception;

import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

/**
 * 入力エラーを、400 と、次の形の JSON で返す。画面は、errors の内容を、入力欄の近くに表示できる。
 * {"message": "入力内容に誤りがあります", "errors": [{"field": "title", "message": "タイトルを入力してください"}]}
 */
@RestControllerAdvice
public class GlobalExceptionHandler {

    public record FieldError(String field, String message) {
    }

    public record ErrorResponse(String message, List<FieldError> errors) {
    }

    /** @NotBlank などの、入力チェックに違反したとき。 */
    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<ErrorResponse> handleValidation(MethodArgumentNotValidException e) {
        List<FieldError> errors = e.getBindingResult().getFieldErrors().stream()
                .map(f -> new FieldError(f.getField(), f.getDefaultMessage()))
                .toList();
        return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                .body(new ErrorResponse("入力内容に誤りがあります", errors));
    }

    /** 存在しない列の指定など、サービスが見つけた入力の誤り。 */
    @ExceptionHandler(InvalidInputException.class)
    public ResponseEntity<ErrorResponse> handleInvalidInput(InvalidInputException e) {
        return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                .body(new ErrorResponse(
                        "入力内容に誤りがあります", List.of(new FieldError(e.getField(), e.getMessage()))));
    }

    /** JSON の形が違う、優先度が HIGH / MEDIUM / LOW でない、日付の形式が違う、など。 */
    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ResponseEntity<ErrorResponse> handleUnreadable(HttpMessageNotReadableException e) {
        return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                .body(new ErrorResponse("リクエストの形式が正しくありません", List.of()));
    }
}
