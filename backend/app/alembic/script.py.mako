docker compose run --rm backend sh -lc 'cat > app/alembic/script.py.mako << "EOF"
<%text>
\"\"\"${message}

Revision ID: ${up_revision}
Revises: ${down_revision | comma,n}
Create Date: ${create_date}
\"\"\"
</%text>
from alembic import op
import sqlalchemy as sa
import sqlmodel  # wichtig für sqlmodel.sql.sqltypes.AutoString etc.

# revision identifiers, used by Alembic.
revision = "${up_revision}"
down_revision = ${None if (not down_revision or down_revision == "None") else repr(down_revision)}
branch_labels = ${None if (not branch_labels) else repr(branch_labels)}
depends_on = ${None if (not depends_on) else repr(depends_on)}

def upgrade():
    ${upgrades if upgrades else "pass"}

def downgrade():
    ${downgrades if downgrades else "pass"}
EOF'
