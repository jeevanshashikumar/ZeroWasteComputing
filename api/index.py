import os
import sys

# Ensure current api/ directory is at the front of sys.path
api_dir = os.path.dirname(os.path.abspath(__file__))
if api_dir not in sys.path:
    sys.path.insert(0, api_dir)

from app import app

# Expose WSGI callable
application = app
