# Datenbank

Die DB wird per Alembic verwaltet. Initialmigration: `b45b2b07aaee` (init).

## Tabellen

### `users`
| Spalte | Typ | Not Null | Hinweise |
|---|---|---|---|
| id | integer | ✓ | PK |
| email | text | ✓ | unique (ix_users_email) |
| username | text | ✓ | unique (ix_users_username) |
| full_name | text |  |  |
| hashed_password | text | ✓ |  |
| role | enum(role_enum) | ✓ | `user`, `reviewer`, `admin` |
| is_active | boolean | ✓ |  |
| created_at | timestamp | ✓ |  |

### `incidents`
| Spalte | Typ | Not Null | Hinweise |
|---|---|---|---|
| id | integer | ✓ | PK |
| title | text | ✓ |  |
| description | text | ✓ |  |
| occurred_at | timestamp | ✓ |  |
| reported_at | timestamp | ✓ |  |
| severity | enum(severity_enum) | ✓ | `near_miss, minor, major, severe, critical` |
| category | enum(category_enum) | ✓ | `clinical, technical, medication, communication, it, radiation` |
| status | enum(incident_status_enum) | ✓ | `draft, submitted, under_review, closed, reopened` |
| status_changed_at | timestamp |  |  |
| location | text |  |  |
| attachments | json | ✓ | Array von Dateinamen |
| is_anonymous | boolean | ✓ |  |
| patient_harm | boolean |  |  |
| corrective_actions | text |  |  |
| reporter_id | int | ✓ | FK → users.id |
| assignee_id | int |  | FK → users.id |

Indizes: `ix_incidents_category`, `ix_incidents_location`, `ix_incidents_reporter_id`, `ix_incidents_severity`, `ix_incidents_status`, `ix_incidents_status_changed_at`.

### `comments`
| Spalte | Typ | Not Null | Hinweise |
|---|---|---|---|
| id | integer | ✓ | PK |
| incident_id | int | ✓ | FK → incidents.id |
| author_id | int | ✓ | FK → users.id |
| content | text | ✓ |  |
| created_at | timestamp | ✓ |  |

Indizes: `ix_comments_author_id`, `ix_comments_incident_id`.

### `incident_watchers`
| Spalte | Typ | Not Null | Hinweise |
|---|---|---|---|
| incident_id | int | ✓ | PK(incident_id, user_id) |
| user_id | int | ✓ |  |
| created_at | timestamp | ✓ |  |

### `audit_logs`
| Spalte | Typ | Not Null | Hinweise |
|---|---|---|---|
| id | integer | ✓ | PK |
| created_at | timestamp | ✓ | Index: `ix_audit_logs_created_at` |
| user_id | int |  | Index: `ix_audit_logs_user_id` |
| action | text | ✓ |  |
| entity | text | ✓ |  |
| entity_id | int |  | Index: `ix_audit_logs_entity_id` |
| details_json | text |  |  |
| prev_hash | text |  |  |
| hash | text |  |  |

### `app_config`
Key/Value-Store (z. B. SLA-Konfiguration).

---

## ER-Diagramm

```mermaid
erDiagram
  users ||--o{ incidents : "reporter_id"
  users ||--o{ incidents : "assignee_id"
  users ||--o{ comments : "author_id"
  incidents ||--o{ comments : "comments"
  incidents ||--o{ incident_watchers : "watchers"

  users {
    int id PK
    text email
    text username
    text full_name
    text hashed_password
    enum role
    bool is_active
    timestamp created_at
  }

  incidents {
    int id PK
    text title
    text description
    timestamp occurred_at
    timestamp reported_at
    enum severity
    enum category
    enum status
    timestamp status_changed_at
    text location
    json attachments
    bool is_anonymous
    bool patient_harm
    text corrective_actions
    int reporter_id FK
    int assignee_id FK
  }

  comments {
    int id PK
    int incident_id FK
    int author_id FK
    text content
    timestamp created_at
  }

  incident_watchers {
    int incident_id PK,FK
    int user_id PK,FK
    timestamp created_at
  }

  audit_logs {
    int id PK
    timestamp created_at
    int user_id
    text action
    text entity
    int entity_id
    text details_json
    text prev_hash
    text hash
  }
```
 
## Migrationen

```bash
# Neue Revision erzeugen (Modelländerungen vorher anpassen)
alembic revision -m "add foo"

# Anwenden
alembic upgrade head

# Zurückrollen
alembic downgrade -1
```
