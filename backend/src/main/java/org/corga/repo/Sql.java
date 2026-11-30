package org.corga.repo;

import java.sql.Time;
import java.sql.Timestamp;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.format.DateTimeFormatter;
import java.util.Map;

import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.jdbc.core.namedparam.SqlParameterSource;
import org.springframework.jdbc.support.GeneratedKeyHolder;

/** Small helpers keeping the SQL portable across HSQLDB, MySQL/MariaDB and SQL Server. */
final class Sql {
    private Sql() {}

    static final DateTimeFormatter HM = DateTimeFormatter.ofPattern("H:mm");

    /** Executes an INSERT and returns the generated identity value. */
    static int insert(NamedParameterJdbcTemplate jdbc, String sql, SqlParameterSource params) {
        var keys = new GeneratedKeyHolder();
        jdbc.update(sql, params, keys);
        Map<String, Object> m = keys.getKeys();
        Object k = m == null || m.isEmpty() ? keys.getKey() : m.values().iterator().next();
        return ((Number) k).intValue();
    }

    static MapSqlParameterSource params() {
        return new MapSqlParameterSource();
    }

    static LocalDateTime ldt(Timestamp t) {
        return t == null ? null : t.toLocalDateTime();
    }

    static LocalDate ld(java.sql.Date d) {
        return d == null ? null : d.toLocalDate();
    }

    static String hm(Time t) {
        return t == null ? null : t.toLocalTime().format(HM);
    }

    static Time time(String hm) {
        try {
            String t = hm.trim();
            return Time.valueOf(LocalTime.parse(t.length() == 4 ? "0" + t : t));
        } catch (RuntimeException e) {
            throw new IllegalArgumentException("Invalid time '" + hm + "', expected format H:mm");
        }
    }

    static String blankToNull(String s) {
        return s == null || s.isBlank() ? null : s.trim();
    }
}
