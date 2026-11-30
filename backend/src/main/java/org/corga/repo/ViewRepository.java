package org.corga.repo;

import java.sql.Connection;
import java.sql.ResultSet;
import java.sql.ResultSetMetaData;
import java.sql.SQLException;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import java.util.regex.Pattern;

import javax.sql.DataSource;

import org.corga.model.Models.TableResult;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

/**
 * Admin "SQL views": either rows of the corga {@code views} table (name + SELECT statement) or real database views
 * whose name starts with {@code corga_}. Only names found in these two lists can ever be executed.
 */
@Repository
public class ViewRepository {

    private static final Pattern SAFE_NAME = Pattern.compile("[A-Za-z0-9_]+");

    private final JdbcTemplate jdbc;
    private final DataSource dataSource;

    public ViewRepository(JdbcTemplate jdbc, DataSource dataSource) {
        this.jdbc = jdbc;
        this.dataSource = dataSource;
    }

    public List<String> names() {
        Set<String> names = new LinkedHashSet<>(
                jdbc.queryForList("SELECT TABLE_NAME FROM views ORDER BY TABLE_NAME", String.class));
        names.addAll(catalogViews());
        return new ArrayList<>(names);
    }

    private List<String> catalogViews() {
        List<String> out = new ArrayList<>();
        try (Connection con = dataSource.getConnection();
                ResultSet rs = con.getMetaData().getTables(null, null, "%", new String[] {"VIEW"})) {
            while (rs.next()) {
                String n = rs.getString("TABLE_NAME");
                String schema = rs.getString("TABLE_SCHEM");
                if (n != null && n.toLowerCase().startsWith("corga_") && SAFE_NAME.matcher(n).matches()
                        && (schema == null || !schema.toUpperCase().startsWith("INFORMATION"))) {
                    out.add(n);
                }
            }
        } catch (SQLException e) {
            // catalog views are optional
        }
        return out;
    }

    public TableResult execute(String name) {
        if (name == null || !names().contains(name)) {
            throw new IllegalArgumentException("Unknown view " + name);
        }
        List<String> stored = jdbc.queryForList("SELECT sql FROM views WHERE TABLE_NAME = ?", String.class, name);
        String query;
        if (!stored.isEmpty() && stored.get(0).trim().toLowerCase().startsWith("select")) {
            query = stored.get(0);
        } else if (SAFE_NAME.matcher(name).matches() && catalogViews().contains(name)) {
            query = "SELECT * FROM " + name;
        } else {
            throw new IllegalArgumentException("View " + name + " cannot be executed");
        }
        return jdbc.query(query, (ResultSet rs) -> {
            ResultSetMetaData md = rs.getMetaData();
            List<String> cols = new ArrayList<>();
            for (int i = 1; i <= md.getColumnCount(); i++) {
                cols.add(md.getColumnLabel(i));
            }
            List<List<Object>> rows = new ArrayList<>();
            while (rs.next()) {
                List<Object> row = new ArrayList<>();
                for (int i = 1; i <= cols.size(); i++) {
                    Object o = rs.getObject(i);
                    row.add(o == null || o instanceof Number || o instanceof Boolean ? o : o.toString());
                }
                rows.add(row);
            }
            return new TableResult(name, cols, rows);
        });
    }
}
