-- Corga schema for Microsoft SQL Server (2012 or later)

CREATE TABLE k_countries (
  id INTEGER NOT NULL PRIMARY KEY,
  country VARCHAR(50) NOT NULL
);

CREATE TABLE k_progress_stati (
  id INTEGER NOT NULL PRIMARY KEY,
  status VARCHAR(50) NOT NULL
);

CREATE TABLE k_roles (
  id INTEGER NOT NULL PRIMARY KEY,
  role_name VARCHAR(50) DEFAULT NULL
);

CREATE TABLE people (
  person_title VARCHAR(50) DEFAULT NULL,
  firstName VARCHAR(100) NOT NULL,
  lastName VARCHAR(100) NOT NULL,
  organization VARCHAR(100) DEFAULT NULL,
  department VARCHAR(100) DEFAULT NULL,
  streetPO VARCHAR(100) DEFAULT NULL,
  zipCode VARCHAR(50) DEFAULT NULL,
  city VARCHAR(100) DEFAULT NULL,
  country_id INTEGER DEFAULT NULL,
  email VARCHAR(100) NOT NULL,
  phone VARCHAR(50) DEFAULT NULL,
  fax VARCHAR(50) DEFAULT NULL,
  personId INTEGER IDENTITY(1,1) PRIMARY KEY,
  gender VARCHAR(50) DEFAULT NULL,
  payment_method VARCHAR(100) DEFAULT NULL,
  entry_date DATE DEFAULT NULL
);

CREATE TABLE papers (
  authors VARCHAR(255) NOT NULL,
  title VARCHAR(255) NOT NULL,
  acronym VARCHAR(255) DEFAULT NULL,
  paper_abstract VARCHAR(MAX) NOT NULL,
  paperId INTEGER IDENTITY(1,1) PRIMARY KEY,
  submission_time DATETIME DEFAULT GETDATE(),
  submitting_person_id INTEGER DEFAULT 0,
  paper_file VARCHAR(255) NOT NULL,
  last_update DATETIME DEFAULT GETDATE(),
  password VARCHAR(50) NOT NULL,
  CONSTRAINT uq_papers_password UNIQUE (password),
  FOREIGN KEY (submitting_person_id) REFERENCES people(personId) ON DELETE CASCADE
);

CREATE TABLE peopleXroles (
  person_id INTEGER NOT NULL,
  role_id INTEGER NOT NULL,
  status VARCHAR(100) DEFAULT NULL,
  PRIMARY KEY (person_id, role_id)
);

CREATE TABLE registrationOptions (
  personId INTEGER NOT NULL,
  optionNumber SMALLINT NOT NULL,
  optionName VARCHAR(255) DEFAULT NULL,
  optionValue VARCHAR(255) DEFAULT NULL,
  id INTEGER IDENTITY(1,1) PRIMARY KEY
);

CREATE TABLE review (
  reviewer_id INTEGER NOT NULL,
  paper_id INTEGER NOT NULL,
  progress_status_id INTEGER NOT NULL,
  detailed_comments_to_the_author VARCHAR(MAX),
  additional_comments_to_the_organisers VARCHAR(MAX),
  overall_grade INTEGER DEFAULT NULL,
  id INTEGER IDENTITY(1,1) PRIMARY KEY
);

CREATE TABLE review_questions (
  id INTEGER NOT NULL PRIMARY KEY,
  question VARCHAR(255) NOT NULL
);

CREATE TABLE review_predefinedAnswersToQuestions (
  id INTEGER NOT NULL PRIMARY KEY,
  question_id INTEGER NOT NULL,
  answer VARCHAR(255) NOT NULL,
  FOREIGN KEY (question_id) REFERENCES review_questions(id) ON DELETE CASCADE
);

CREATE TABLE review_values (
  id INTEGER IDENTITY(1,1) PRIMARY KEY,
  answer_id_closed_question INTEGER DEFAULT NULL,
  answer_open_question VARCHAR(MAX),
  review_id INTEGER NOT NULL,
  question_id INTEGER NOT NULL,
  FOREIGN KEY (answer_id_closed_question) REFERENCES review_predefinedAnswersToQuestions(id) ON DELETE NO ACTION,
  FOREIGN KEY (review_id) REFERENCES review(id) ON DELETE CASCADE,
  FOREIGN KEY (question_id) REFERENCES review_questions(id) ON DELETE NO ACTION
);

CREATE TABLE views (
  id INTEGER IDENTITY(1,1) PRIMARY KEY,
  TABLE_NAME VARCHAR(45) NOT NULL,
  sql VARCHAR(MAX) NOT NULL
);

CREATE TABLE days (
  dayId INTEGER IDENTITY(1,1) PRIMARY KEY,
  name VARCHAR(50) NOT NULL,
  heading VARCHAR(255) NULL
);

CREATE TABLE invited_speeches (
  speechId INTEGER IDENTITY(1,1) PRIMARY KEY,
  speakers VARCHAR(50) NULL,
  title VARCHAR(255) NOT NULL,
  speech_abstract VARCHAR(2000) NULL,
  contact_person_id INTEGER NULL,
  FOREIGN KEY (contact_person_id) REFERENCES people(personId) ON DELETE CASCADE
);

CREATE TABLE k_breaks (
  id INTEGER PRIMARY KEY,
  break_name VARCHAR(50) NULL
);

CREATE TABLE programme (
  from_ TIME NOT NULL,
  to_ TIME NOT NULL,
  presenter VARCHAR(50) NULL,
  title VARCHAR(255) NOT NULL,
  programmeEntryId INTEGER IDENTITY(1,1) PRIMARY KEY,
  entry_type VARCHAR(50) NULL,
  ref_id INTEGER NULL,
  speech_abstract VARCHAR(2000) NULL,
  contact_person_id INTEGER NULL,
  day_id INTEGER NULL,
  FOREIGN KEY (contact_person_id) REFERENCES people(personId) ON DELETE CASCADE,
  FOREIGN KEY (day_id) REFERENCES days(dayId) ON DELETE CASCADE
);
