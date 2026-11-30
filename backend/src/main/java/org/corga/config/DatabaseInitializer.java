package org.corga.config;

import java.sql.Connection;
import java.sql.DatabaseMetaData;
import java.sql.ResultSet;
import java.sql.SQLException;

import javax.sql.DataSource;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.io.ClassPathResource;
import org.springframework.jdbc.datasource.init.ResourceDatabasePopulator;
import org.springframework.stereotype.Component;

/**
 * Creates the (unchanged) corga schema and its seed data on an empty database.
 * The dialect is derived from the JDBC URL; the scripts live in db/&lt;dialect&gt;/schema.sql and db/data.sql
 * and can equally be executed by hand.
 */
@Component
public class DatabaseInitializer implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(DatabaseInitializer.class);

    private final DataSource dataSource;
    private final CorgaProperties props;

    public DatabaseInitializer(DataSource dataSource, CorgaProperties props) {
        this.dataSource = dataSource;
        this.props = props;
    }

    @Override
    public void run(ApplicationArguments args) throws Exception {
        if ("never".equalsIgnoreCase(props.db().init())) {
            return;
        }
        try (Connection con = dataSource.getConnection()) {
            if (tableExists(con, "k_countries")) {
                return;
            }
            String dialect = dialect(con.getMetaData().getURL());
            log.info("Empty database detected - creating corga schema ({})", dialect);
            var populator = new ResourceDatabasePopulator(
                    new ClassPathResource("db/" + dialect + "/schema.sql"),
                    new ClassPathResource("db/data.sql"));
            populator.setSqlScriptEncoding("UTF-8");
            populator.populate(con);
        }
    }

    private static boolean tableExists(Connection con, String table) throws SQLException {
        DatabaseMetaData md = con.getMetaData();
        for (String name : new String[] {table, table.toUpperCase(), table.toLowerCase()}) {
            try (ResultSet rs = md.getTables(null, null, name, new String[] {"TABLE"})) {
                if (rs.next()) {
                    return true;
                }
            }
        }
        return false;
    }

    static String dialect(String url) {
        String u = url.toLowerCase();
        if (u.startsWith("jdbc:hsqldb")) return "hsqldb";
        if (u.startsWith("jdbc:mysql") || u.startsWith("jdbc:mariadb")) return "mysql";
        if (u.startsWith("jdbc:sqlserver") || u.startsWith("jdbc:jtds")) return "mssql";
        throw new IllegalStateException("Unsupported database for automatic setup: " + url
                + " - run the scripts from src/main/resources/db manually and set corga.db.init=never");
    }
}
