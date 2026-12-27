#include <stdint.h>
#include <stdio.h>

typedef struct Log Log;                 /* opaque: C never looks inside */
typedef struct { double value; uint32_t count; } Average;

Log *log_new(void);
void log_add(Log *log, double reading);
Average log_average(const Log *log);
void log_free(Log *log);

int main(void) {
    Log *log = log_new();
    log_add(log, 1.0);
    log_add(log, 2.0);
    log_add(log, 3.0);
    Average a = log_average(log);
    printf("average %.1f of %u readings\n", a.value, a.count);
    log_free(log);
    return 0;
}
