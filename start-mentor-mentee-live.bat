@echo off
rem Starts everything like start-mentor-mentee.bat, but the frontend serves the
rem captured LIVE production snapshot (live-release/) instead of the React source.
rem Source-only fixes are NOT visible in this mode.
call "%~dp0start-mentor-mentee.bat" --live %*
