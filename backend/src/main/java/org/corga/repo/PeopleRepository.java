package org.corga.repo;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import org.corga.model.Models.Country;
import org.corga.model.Models.Option;
import org.corga.model.Models.Person;
import org.corga.model.Models.PersonInput;
import org.corga.model.Models.Reviewer;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
public class PeopleRepository {

    private static final String SELECT = "SELECT p.personId, p.person_title, p.firstName, p.lastName, p.organization,"
            + " p.department, p.streetPO, p.zipCode, p.city, p.country_id, c.country, p.email, p.phone, p.fax,"
            + " p.gender, p.payment_method, p.entry_date"
            + " FROM people p LEFT JOIN k_countries c ON p.country_id = c.id";

    private final NamedParameterJdbcTemplate jdbc;

    public PeopleRepository(NamedParameterJdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    private static Person map(ResultSet rs, int i) throws SQLException {
        int cid = rs.getInt("country_id");
        return new Person(rs.getInt("personId"), rs.getString("person_title"), rs.getString("firstName"),
                rs.getString("lastName"), rs.getString("organization"), rs.getString("department"),
                rs.getString("streetPO"), rs.getString("zipCode"), rs.getString("city"),
                rs.wasNull() ? null : cid, rs.getString("country"), rs.getString("email"), rs.getString("phone"),
                rs.getString("fax"), rs.getString("gender"), rs.getString("payment_method"),
                Sql.ld(rs.getDate("entry_date")));
    }

    public List<Country> countries() {
        return jdbc.query("SELECT id, country FROM k_countries ORDER BY country",
                (rs, i) -> new Country(rs.getInt("id"), rs.getString("country")));
    }

    public int insert(PersonInput p, String paymentMethod) {
        return Sql.insert(jdbc,
                "INSERT INTO people (person_title, firstName, lastName, organization, department, streetPO, zipCode,"
                        + " city, country_id, email, phone, fax, gender, payment_method, entry_date)"
                        + " VALUES (:title, :first, :last, :org, :dep, :street, :zip, :city, :country, :email, :phone,"
                        + " :fax, :gender, :payment, :today)",
                bind(p).addValue("payment", paymentMethod).addValue("today", java.sql.Date.valueOf(LocalDate.now())));
    }

    public void update(int personId, PersonInput p) {
        jdbc.update("UPDATE people SET person_title = :title, firstName = :first, lastName = :last,"
                + " organization = :org, department = :dep, streetPO = :street, zipCode = :zip, city = :city,"
                + " country_id = :country, email = :email, phone = :phone, fax = :fax, gender = :gender"
                + " WHERE personId = :id", bind(p).addValue("id", personId));
    }

    public void setPaymentMethod(int personId, String paymentMethod) {
        jdbc.update("UPDATE people SET payment_method = :pm WHERE personId = :id",
                Sql.params().addValue("pm", paymentMethod).addValue("id", personId));
    }

    private static org.springframework.jdbc.core.namedparam.MapSqlParameterSource bind(PersonInput p) {
        return Sql.params().addValue("title", Sql.blankToNull(p.personTitle())).addValue("first", p.firstName().trim())
                .addValue("last", p.lastName().trim()).addValue("org", p.organization())
                .addValue("dep", Sql.blankToNull(p.department())).addValue("street", p.streetPO())
                .addValue("zip", p.zipCode()).addValue("city", p.city()).addValue("country", p.countryId())
                .addValue("email", p.email().trim()).addValue("phone", Sql.blankToNull(p.phone()))
                .addValue("fax", Sql.blankToNull(p.fax())).addValue("gender", p.gender());
    }

    public Optional<Person> find(int personId) {
        return jdbc.query(SELECT + " WHERE p.personId = :id", Sql.params().addValue("id", personId),
                PeopleRepository::map).stream().findFirst();
    }

    public Optional<Person> findByEmail(String email) {
        return jdbc.query(SELECT + " WHERE LOWER(p.email) = :email ORDER BY p.personId",
                Sql.params().addValue("email", email.trim().toLowerCase()), PeopleRepository::map).stream()
                .findFirst();
    }

    public List<Person> findByRole(int roleId) {
        return jdbc.query(SELECT + " WHERE p.personId IN (SELECT person_id FROM peopleXroles WHERE role_id = :r)"
                + " ORDER BY p.lastName, p.firstName", Sql.params().addValue("r", roleId), PeopleRepository::map);
    }

    // ---- roles
    public boolean hasRole(int personId, int roleId) {
        Integer n = jdbc.queryForObject("SELECT COUNT(*) FROM peopleXroles WHERE person_id = :p AND role_id = :r",
                Sql.params().addValue("p", personId).addValue("r", roleId), Integer.class);
        return n != null && n > 0;
    }

    public void addRole(int personId, int roleId, String status) {
        if (!hasRole(personId, roleId)) {
            jdbc.update("INSERT INTO peopleXroles (person_id, role_id, status) VALUES (:p, :r, :s)",
                    Sql.params().addValue("p", personId).addValue("r", roleId).addValue("s", status));
        }
    }

    public void setRoleStatus(int personId, int roleId, String status) {
        jdbc.update("UPDATE peopleXroles SET status = :s WHERE person_id = :p AND role_id = :r",
                Sql.params().addValue("p", personId).addValue("r", roleId).addValue("s", status));
    }

    public List<Integer> roles(int personId) {
        return jdbc.queryForList("SELECT role_id FROM peopleXroles WHERE person_id = :p ORDER BY role_id",
                Sql.params().addValue("p", personId), Integer.class);
    }

    public void removeRole(int personId, int roleId) {
        jdbc.update("DELETE FROM peopleXroles WHERE person_id = :p AND role_id = :r",
                Sql.params().addValue("p", personId).addValue("r", roleId));
    }

    /** Removes a person completely (papers and programme contacts cascade in the database). */
    public void delete(int personId) {
        var p = Sql.params().addValue("p", personId);
        jdbc.update("DELETE FROM review_values WHERE review_id IN (SELECT id FROM review WHERE reviewer_id = :p)", p);
        jdbc.update("DELETE FROM review WHERE reviewer_id = :p", p);
        jdbc.update("DELETE FROM registrationOptions WHERE personId = :p", p);
        jdbc.update("DELETE FROM peopleXroles WHERE person_id = :p", p);
        jdbc.update("DELETE FROM people WHERE personId = :p", p);
    }

    // ---- registration options
    public void replaceOptions(int personId, List<Option> options) {
        jdbc.update("DELETE FROM registrationOptions WHERE personId = :p", Sql.params().addValue("p", personId));
        if (options == null) {
            return;
        }
        for (Option o : options) {
            jdbc.update("INSERT INTO registrationOptions (personId, optionNumber, optionName, optionValue)"
                    + " VALUES (:p, :n, :name, :value)", Sql.params().addValue("p", personId)
                    .addValue("n", o.optionNumber()).addValue("name", o.optionName()).addValue("value", o.optionValue()));
        }
    }

    public List<Option> options(int personId) {
        return jdbc.query("SELECT optionNumber, optionName, optionValue FROM registrationOptions"
                + " WHERE personId = :p ORDER BY optionNumber", Sql.params().addValue("p", personId),
                (rs, i) -> new Option(rs.getInt("optionNumber"), rs.getString("optionName"),
                        rs.getString("optionValue")));
    }

    // ---- reviewers
    public List<Reviewer> reviewers() {
        return jdbc.query("SELECT p.personId, p.firstName, p.lastName, p.email, p.organization, x.status"
                + " FROM people p INNER JOIN peopleXroles x ON p.personId = x.person_id WHERE x.role_id = 2"
                + " ORDER BY p.lastName, p.firstName", (rs, i) -> new Reviewer(rs.getInt("personId"),
                        rs.getString("firstName"), rs.getString("lastName"), rs.getString("email"),
                        rs.getString("organization"), rs.getString("status")));
    }
}
