package org.corga.config;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.boot.DefaultApplicationArguments;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.embedded.EmbeddedDatabase;
import org.springframework.jdbc.datasource.embedded.EmbeddedDatabaseBuilder;
import org.springframework.jdbc.datasource.embedded.EmbeddedDatabaseType;

class DatabaseInitializerTest {

    private EmbeddedDatabase database;
    private JdbcTemplate jdbc;
    private DatabaseInitializer initializer;

    @BeforeEach
    void setUp() {
        database = new EmbeddedDatabaseBuilder().generateUniqueName(true).setType(EmbeddedDatabaseType.HSQL).build();
        jdbc = new JdbcTemplate(database);
        jdbc.execute("CREATE TABLE k_countries (id INTEGER PRIMARY KEY)");
        jdbc.execute("CREATE TABLE papers (password VARCHAR(50) NOT NULL)");
        var props = mock(CorgaProperties.class);
        when(props.db()).thenReturn(new CorgaProperties.Db("auto"));
        initializer = new DatabaseInitializer(database, props);
    }

    @AfterEach
    void tearDown() {
        database.shutdown();
    }

    @Test
    void upgradesExistingDatabaseAndCanRunAgain() throws Exception {
        jdbc.update("INSERT INTO papers (password) VALUES (?)", "existing");
        initializer.run(new DefaultApplicationArguments());
        initializer.run(new DefaultApplicationArguments());

        assertThrows(DuplicateKeyException.class,
                () -> jdbc.update("INSERT INTO papers (password) VALUES (?)", "existing"));
        jdbc.update("INSERT INTO papers (password) VALUES (?)", "distinct");
        assertEquals(2, jdbc.queryForObject("SELECT COUNT(*) FROM papers", Integer.class));
    }

    @Test
    void refusesToStartWithDuplicateStoredPasswordsWithoutChangingThem() {
        jdbc.update("INSERT INTO papers (password) VALUES (?)", "existing");
        jdbc.update("INSERT INTO papers (password) VALUES (?)", "existing");

        var error = assertThrows(IllegalStateException.class,
                () -> initializer.run(new DefaultApplicationArguments()));
        assertTrue(error.getMessage().contains("Resolve duplicate values"));
        assertEquals(2, jdbc.queryForObject("SELECT COUNT(*) FROM papers", Integer.class));
    }
}
