"""initial
Revision ID: 0001_init
Revises: 
Create Date: 2025-08-15 00:00:00.000000
"""
from alembic import op
import sqlalchemy as sa

# revision identifiers, used by Alembic.
revision = '0001_init'
down_revision = None
branch_labels = None
depends_on = None

def upgrade():
    # tables are generated from metadata in env.py (autogenerate recommended)
    pass

def downgrade():
    pass
