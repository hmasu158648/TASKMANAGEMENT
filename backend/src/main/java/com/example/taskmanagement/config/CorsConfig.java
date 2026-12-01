package com.example.taskmanagement.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.CorsRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

/**
 * CORS(別のオリジンの画面から、API を呼ぶことの許可)の設定。
 *
 * 開発は、Vite の中継(proxy)で動くため、本来は不要。中継を使わずに、画面(localhost:5173)から
 * API(localhost:8080)を直接呼ぶ場合と、将来の公開に備えて、最小限の許可を入れておく。
 *
 * - 許可するオリジン: 設定 app.cors.allowed-origins(既定 http://localhost:5173)。カンマ区切りで複数指定できる。
 * - 許可するメソッド: GET、POST(登録)、PUT・PATCH(更新・移動)、DELETE(削除)、と、事前確認の OPTIONS。
 * - 認証情報(Cookie など)は、許可しない。
 */
@Configuration
public class CorsConfig implements WebMvcConfigurer {

    private final String[] allowedOrigins;

    public CorsConfig(@Value("${app.cors.allowed-origins:http://localhost:5173}") String[] allowedOrigins) {
        this.allowedOrigins = allowedOrigins;
    }

    @Override
    public void addCorsMappings(CorsRegistry registry) {
        registry.addMapping("/api/**")
                .allowedOrigins(allowedOrigins)
                .allowedMethods("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS")
                .allowedHeaders("*")
                .allowCredentials(false)
                .maxAge(3600);
    }
}
