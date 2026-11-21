package com.dinfolio.config;

import com.zaxxer.hikari.HikariDataSource;
import org.springframework.boot.context.properties.ConfigurationPropertiesBinding;
import org.springframework.core.convert.converter.Converter;
import org.springframework.stereotype.Component;

import javax.sql.DataSource;

@Component
@ConfigurationPropertiesBinding
public class DatabaseTypeConverter implements Converter<String, Class<? extends DataSource>> {

    @Override
    public Class<? extends DataSource> convert(String source) {
        // Allows values like "MySQL", "PostgreSQL", "Oracle", or empty in spring.datasource.type
        // while binding safely to HikariDataSource
        return HikariDataSource.class;
    }
}
