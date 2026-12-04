# Host logic tests for both boards (gcc; no PIC, no XC8). Run:  make -C tests
# EP = path to the EasyPIC-XC8 repo (default: ~/MPLABXProjects/EasyPIC-XC8)
EP ?= $(HOME)/MPLABXProjects/EasyPIC-XC8
CFLAGS = -std=c11 -w -I $(EP)/tests/host/mock -I $(EP)/include
LIB_DEPS = $(wildcard $(EP)/include/*.h $(EP)/include/*/*.h $(EP)/include/easypic/detail/*) $(EP)/tests/host/mock_defs.c $(EP)/tests/host/mock/xc.h
test: test_board1 test_board2
	./test_board1
	./test_board2
test_board1: test_board1.c ../board1/*.h ../board1/main.c ../common/*.h $(LIB_DEPS)
	$(CC) $(CFLAGS) -I ../board1 -o $@ test_board1.c $(EP)/tests/host/mock_defs.c
test_board2: test_board2.c ../board2/*.h ../board2/main.c ../common/*.h $(LIB_DEPS)
	$(CC) $(CFLAGS) -I ../board2 -o $@ test_board2.c $(EP)/tests/host/mock_defs.c
clean:
	rm -f test_board1 test_board2
.PHONY: test clean
